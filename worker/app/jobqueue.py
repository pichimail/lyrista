"""Queue abstraction.

Redis/RQ for separation when REDIS_URL is set and reachable; otherwise a single
in-process separation worker (to avoid CPU contention between Demucs runs) plus a
small thread pool for the fast tasks (MIDI, STT, render), so a transcription never
blocks behind a 5-minute separation.
"""
from __future__ import annotations

import logging
import queue
import threading
from concurrent.futures import ThreadPoolExecutor
from typing import Callable, TypeVar

from .config import settings

log = logging.getLogger("lyrista.queue")

T = TypeVar("T")


class InProcessQueue:
    mode = "inprocess"

    def __init__(self) -> None:
        self.concurrency = max(1, int(getattr(settings, "max_concurrent", 1)))
        self._q: queue.Queue[str] = queue.Queue()
        self._pending: list[str] = []
        self._lock = threading.Lock()
        self._active: set[str] = set()
        self._fast = ThreadPoolExecutor(max_workers=4, thread_name_prefix="lyrista-fast")
        threading.Thread(target=self._loop, name="lyrista-separate", daemon=True).start()

    def enqueue(self, job_id: str) -> None:
        with self._lock:
            if job_id in self._pending or job_id in self._active:
                return  # idempotent
            self._pending.append(job_id)
        self._q.put(job_id)

    def position(self, job_id: str) -> int:
        with self._lock:
            if job_id in self._active:
                return 1
            return self._pending.index(job_id) + 1 if job_id in self._pending else 0

    def size(self) -> int:
        with self._lock:
            return len(self._pending) + len(self._active)

    def run_fast(self, fn: Callable[[], T]) -> T:
        """MIDI / STT / render: short CPU tasks that must not queue behind separation."""
        return self._fast.submit(fn).result()

    def _loop(self) -> None:
        from .pipeline import run_job  # imported lazily so the API boots fast

        while True:
            job_id = self._q.get()
            with self._lock:
                if job_id in self._pending:
                    self._pending.remove(job_id)
                self._active.add(job_id)
            try:
                run_job(job_id)
            except Exception:  # run_job records its own errors; this is a last resort
                log.exception("job %s crashed", job_id)
            finally:
                with self._lock:
                    self._active.discard(job_id)


class RQQueue:
    mode = "redis"

    def __init__(self, url: str) -> None:
        from redis import Redis
        from rq import Queue

        self._redis = Redis.from_url(url)
        self._redis.ping()
        self._q = Queue("lyrista", connection=self._redis, default_timeout=3 * 60 * 60)
        self._fast = ThreadPoolExecutor(max_workers=4, thread_name_prefix="lyrista-fast")

    def enqueue(self, job_id: str) -> None:
        from uuid import uuid4
        self._q.enqueue("app.pipeline.run_job", job_id, job_id=f"{job_id}-{uuid4().hex[:8]}", result_ttl=3600, failure_ttl=86400)

    def position(self, job_id: str) -> int:
        ids = self._q.job_ids
        return next((i + 1 for i, item in enumerate(ids) if item.startswith(job_id + "-")), 0)

    def size(self) -> int:
        return len(self._q)

    def run_fast(self, fn: Callable[[], T]) -> T:
        """With RQ, fast tasks stay in the API process (they are seconds, not minutes)."""
        return self._fast.submit(fn).result()


def get_queue() -> InProcessQueue | RQQueue:
    if settings.redis_url:
        try:
            q = RQQueue(settings.redis_url)
            log.info("queue: redis (%s)", settings.redis_url)
            return q
        except Exception as exc:  # dev fallback, reported by /health
            raise RuntimeError("Configured Redis queue unavailable") from exc
    log.info("queue: in-process (separation concurrency %s)", getattr(settings, "max_concurrent", 1))
    return InProcessQueue()

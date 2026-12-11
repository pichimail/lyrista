"""Job state lives on disk (DATA_DIR/jobs/<id>/job.json) so the API and RQ workers share it via a volume."""
from __future__ import annotations

import json
import os
import re
import shutil
import time
import uuid
from pathlib import Path

from .config import settings

JOBS_DIR = settings.data_dir / "jobs"
ID_RE = re.compile(r"^[a-f0-9]{12}$")


def new_id() -> str:
    return uuid.uuid4().hex[:12]


def valid_id(job_id: str) -> bool:
    return bool(ID_RE.fullmatch(job_id))


def job_dir(job_id: str) -> Path:
    return JOBS_DIR / job_id


def _file(job_id: str) -> Path:
    return job_dir(job_id) / "job.json"


def read(job_id: str) -> dict | None:
    path = _file(job_id)
    for _ in range(3):
        if not path.exists():
            return None
        try:
            return json.loads(path.read_text())
        except (json.JSONDecodeError, OSError):
            time.sleep(0.05)
    return None


def write(job: dict) -> dict:
    path = _file(job["id"])
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(f".{os.getpid()}.{uuid.uuid4().hex}.tmp")
    tmp.write_text(json.dumps(job))
    os.replace(tmp, path)
    return job


def update(job_id: str, **fields) -> dict | None:
    job = read(job_id)
    if job is None:
        return None
    job.update(fields)
    job["updated_at"] = time.time()
    return write(job)


def cancel_requested(job_id: str) -> bool:
    return (job_dir(job_id) / "cancel").exists()


def request_cancel(job_id: str) -> None:
    flag = job_dir(job_id) / "cancel"
    flag.parent.mkdir(parents=True, exist_ok=True)
    flag.touch()


def remove(job_id: str) -> None:
    shutil.rmtree(job_dir(job_id), ignore_errors=True)


def midi_index(job_id: str) -> dict[str, dict]:
    out: dict[str, dict] = {}
    folder = job_dir(job_id) / "midi"
    if folder.exists():
        for meta in folder.glob("*.json"):
            try:
                out[meta.stem] = json.loads(meta.read_text())
            except (json.JSONDecodeError, OSError):
                continue
    return out


def cleanup_expired(ttl_hours: int) -> int:
    """Delete finished jobs older than the TTL. Returns how many were removed."""
    if not JOBS_DIR.exists():
        return 0
    cutoff = time.time() - ttl_hours * 3600
    removed = 0
    for folder in JOBS_DIR.iterdir():
        job = read(folder.name) if folder.is_dir() else None
        if job and job.get("status") in {"done", "error", "cancelled"} and job.get("created_at", time.time()) < cutoff:
            shutil.rmtree(folder, ignore_errors=True)
            removed += 1
    return removed

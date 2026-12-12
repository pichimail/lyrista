"""Lyrista audio worker — FastAPI.

POST /jobs                       upload | url, model, shifts, overlap, two_stems, start, end -> job
GET  /jobs/{id}                  JSON, or SSE when Accept: text/event-stream
GET  /jobs/{id}/events           SSE progress stream
GET  /jobs/{id}/stems/{stem}     ?format=wav|mp3|flac [&download=1]
GET  /jobs/{id}/peaks/{name}     waveform envelope (stems + "mix")
GET  /jobs/{id}/beats            beat grid (seconds)
GET  /jobs/{id}/mix              normalized input
GET  /jobs/{id}/download.zip     ?format=wav|mp3|flac&include=stems,midi
POST /jobs/{id}/render           {stems:{name:gain_db}, semitones, tempo, format} -> mixed file
POST /midi                       {job_id, stem, onset, frame, min_note_ms, min_hz, max_hz, pitch_bends}
GET  /jobs/{id}/midi/{stem}.mid
POST /jobs/{id}/retry  DELETE /jobs/{id}  POST /convert  GET /health
"""
from __future__ import annotations

import asyncio
import json
import logging
import re
import shutil
import tempfile
import threading
import time
import zipfile
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from pydantic import BaseModel, Field
from starlette.background import BackgroundTask
from starlette.concurrency import run_in_threadpool

from . import pipeline, store
from .config import MODELS, detect_device, ffmpeg_bin, settings
from .jobqueue import get_queue

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("lyrista.api")

VERSION = "2.1.1"
app = FastAPI(title="Lyrista audio worker", version=VERSION, description="Demucs stems, Basic Pitch MIDI, librosa analysis, ffmpeg mix rendering.")
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition", "Content-Range", "Accept-Ranges", "Content-Length"],
)

store.JOBS_DIR.mkdir(parents=True, exist_ok=True)
QUEUE = get_queue()
pipeline.QUEUE_ENQUEUER = QUEUE.enqueue  # used by pipeline.duplicate_job
NAME_RE = re.compile(r"^[a-z_]{2,16}$")
FINAL = {"done", "error", "cancelled"}
FORMATS = {"wav": "audio/wav", "mp3": "audio/mpeg", "flac": "audio/flac"}


ERROR_STATUS = {
    "URL_DISABLED": 403,
    "INVALID_URL": 400,
    "SOURCE_RESTRICTED": 422,
    "SOURCE_AUTH_REQUIRED": 422,
    "UNSUPPORTED_SOURCE": 422,
    "SOURCE_UNAVAILABLE": 502,
    "DOWNLOAD_TIMEOUT": 504,
    "FILE_TOO_LARGE": 413,
    "WORKER_OFFLINE": 503,
    "MODEL_UNAVAILABLE": 503,
    "PROCESSING_FAILED": 500,
}


class ApiError(HTTPException):
    def __init__(self, status: int, code: str, message: str) -> None:
        super().__init__(status_code=status, detail={"code": code, "message": message})


@app.exception_handler(HTTPException)
async def http_error(_: Request, exc: HTTPException) -> JSONResponse:
    detail = exc.detail if isinstance(exc.detail, dict) else {"code": "error", "message": str(exc.detail)}
    return JSONResponse({"error": detail}, status_code=exc.status_code)


@app.exception_handler(Exception)
async def unhandled(_: Request, exc: Exception) -> JSONResponse:
    """Last line of defence: never leak a traceback or an internal URL to the client."""
    log.exception("unhandled error")
    return JSONResponse({"error": {"code": "PROCESSING_FAILED", "message": "Something went wrong on the worker. Try again."}}, status_code=500)


@app.exception_handler(RequestValidationError)
async def validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
    first = exc.errors()[0] if exc.errors() else {}
    field = ".".join(str(part) for part in first.get("loc", [])[1:]) or "body"
    return JSONResponse({"error": {"code": "invalid_request", "message": f"{field}: {first.get('msg', 'invalid value')}"}}, status_code=422)


def _cleanup_loop() -> None:
    while True:
        try:
            removed = store.cleanup_expired(settings.job_ttl_hours)
            if removed:
                log.info("removed %d expired jobs", removed)
        except Exception:
            log.exception("cleanup failed")
        time.sleep(1800)


threading.Thread(target=_cleanup_loop, name="lyrista-cleanup", daemon=True).start()


# ----------------------------------------------------------------- helpers

def public(job: dict) -> dict:
    # Never leave a job stuck in an active status: if the worker stopped reporting, fail it honestly.
    if job.get("status") == "running" and time.time() - job.get("updated_at", 0) > settings.stuck_seconds:
        job = store.update(job["id"], status="error", stage="error", error_code="PROCESSING_FAILED",
                           error="The worker stopped responding during this job. Retry to resume from the last stage.",
                           detail=None) or job
    out = {k: v for k, v in job.items() if k not in {"source"}}
    src = job.get("source", {})
    out["source"] = {"type": src.get("type"), "filename": src.get("filename"), "url": src.get("url")}
    out["position"] = QUEUE.position(job["id"]) if job.get("status") == "queued" else 0
    out["midi"] = store.midi_index(job["id"])
    return out


def require_job(job_id: str, done: bool = False) -> dict:
    if not store.valid_id(job_id):
        raise ApiError(400, "invalid_id", "Job ids are 12 hex characters.")
    job = store.read(job_id)
    if job is None:
        raise ApiError(404, "not_found", f"No job with that id. Jobs expire after {settings.job_ttl_hours} hours.")
    if done and job.get("status") != "done":
        raise ApiError(409, "not_ready", f"Job is {job.get('status')}, not done.")
    return job


def require_name(job: dict, name: str, allow_mix: bool = False) -> str:
    stems = (job.get("result") or {}).get("stems", [])
    if not NAME_RE.match(name) or (name not in stems and not (allow_mix and name == "mix")):
        raise ApiError(404, "unknown_stem", f"'{name}' isn't a stem of this job. Available: {', '.join(stems)}.")
    return name


def require_format(fmt: str) -> str:
    if fmt not in FORMATS:
        raise ApiError(400, "invalid_format", "format must be wav, mp3 or flac.")
    return fmt


def safe_base(job: dict) -> str:
    base = re.sub(r"[^A-Za-z0-9 _.-]+", "", job.get("name") or job["id"]).strip()[:60]
    return base or job["id"]


async def save_upload(file: UploadFile, dest: Path) -> int:
    limit = settings.max_upload_mb * 1024 * 1024
    size = 0
    dest.parent.mkdir(parents=True, exist_ok=True)
    with dest.open("wb") as fh:
        while chunk := await file.read(1024 * 1024):
            size += len(chunk)
            if size > limit:
                fh.close()
                dest.unlink(missing_ok=True)
                raise ApiError(413, "file_too_large", f"Uploads are limited to {settings.max_upload_mb} MB.")
            fh.write(chunk)
    if size == 0:
        raise ApiError(400, "empty_file", "That file is empty.")
    return size


# ------------------------------------------------------------------ routes

@app.get("/")
def root() -> dict:
    return {"name": "lyrista-worker", "version": VERSION, "openapi": "/docs"}


@app.get("/health")
def health() -> dict:
    return {
        "ok": True,
        "version": VERSION,
        "queue": QUEUE.mode,
        "queued": QUEUE.size(),
        "concurrency": getattr(settings, "max_concurrent", 1),
        "stuck_seconds": settings.stuck_seconds,
        "device": detect_device(),
        "default_model": settings.default_model,
        "models": [{"id": k, "label": v["label"], "stems": v["stems"]} for k, v in MODELS.items()],
        "formats": list(FORMATS),
        "limits": {"shifts": [1, 5], "overlap": [0.1, 0.5], "semitones": [-12, 12], "tempo": [0.5, 2.0]},
        "ytdlp": settings.enable_ytdlp,
        "stt": True,
        "lyrics": False,
        "js_runtime": bool(settings.ytdlp_js_runtime),
        "max_duration_seconds": settings.max_duration,
        "max_upload_mb": settings.max_upload_mb,
        "ffmpeg": shutil.which(ffmpeg_bin()) is not None or Path(ffmpeg_bin()).exists(),
    }


@app.post("/jobs", status_code=201)
async def create_job(
    file: UploadFile | None = File(None),
    url: str | None = Form(None),
    model: str = Form(None),
    name: str | None = Form(None),
    shifts: int = Form(1),
    overlap: float = Form(0.25),
    two_stems: str | None = Form(None),
    start: float | None = Form(None),
    end: float | None = Form(None),
) -> dict:
    model = model or settings.default_model
    if model not in MODELS:
        raise ApiError(400, "invalid_model", f"model must be one of {', '.join(MODELS)}.")
    if bool(file) == bool(url):
        raise ApiError(400, "invalid_input", "Send exactly one of `file` (multipart) or `url`.")
    if url:
        if not settings.enable_ytdlp:
            raise ApiError(403, "URL_DISABLED", "YouTube import is disabled on this worker. Upload a file instead.")
        try:
            url = pipeline.normalize_url(url)
        except pipeline.PipelineError as exc:
            raise ApiError(400, exc.code, str(exc)) from exc
    if not 1 <= shifts <= 5:
        raise ApiError(400, "invalid_option", "shifts must be between 1 and 5.")
    if not 0.1 <= overlap <= 0.5:
        raise ApiError(400, "invalid_option", "overlap must be between 0.1 and 0.5.")
    two_stems = (two_stems or "").strip() or None
    if two_stems and two_stems not in MODELS[model]["stems"]:
        raise ApiError(400, "invalid_option", f"two_stems must be one of {', '.join(MODELS[model]['stems'])} for {model}.")
    if start is not None and start < 0:
        raise ApiError(400, "invalid_option", "start must be 0 or more seconds.")
    if end is not None and end < (start or 0) + 1:
        raise ApiError(400, "invalid_option", "The range must be at least one second long.")

    if QUEUE.size() >= 12:
        raise ApiError(429, "QUEUE_FULL", "Local CPU queue is full. Retry after jobs finish.")
    job_id = store.new_id()
    folder = store.job_dir(job_id)
    if file:
        suffix = re.sub(r"[^a-z0-9.]", "", Path(file.filename or "audio").suffix.lower())[:8] or ".bin"
        stored = f"original{suffix}"
        try:
            size = await save_upload(file, folder / "input" / stored)
        except Exception:
            store.remove(job_id)
            raise
        source = {"type": "upload", "filename": (file.filename or "audio")[:200], "stored_as": stored, "bytes": size}
        default_name = Path(file.filename or "Untitled").stem
    else:
        (folder / "input").mkdir(parents=True, exist_ok=True)
        source = {"type": "url", "url": url.strip()[:2000]}
        default_name = url.strip()

    now = time.time()
    job = {
        "id": job_id,
        "name": (name or default_name)[:120],
        "model": model,
        "options": {"shifts": shifts, "overlap": round(overlap, 2), "two_stems": two_stems, "start": start, "end": end},
        "device": detect_device(),
        "status": "queued",
        "stage": "queued",
        "progress": 0.0,
        "eta_seconds": None,
        "detail": None,
        "created_at": now,
        "updated_at": now,
        "started_at": None,
        "finished_at": None,
        "error": None,
        "result": None,
        "source": source,
    }
    store.write(job)
    try:
        QUEUE.enqueue(job_id)
    except Exception:
        store.update(job_id, status="error", stage="error", error="Queue unavailable. Retry this job.")
        raise ApiError(503, "QUEUE_UNAVAILABLE", "Audio queue unavailable.")
    return public(job)


async def _events(job_id: str, request: Request):
    last, last_sent = None, 0.0
    while True:
        if await request.is_disconnected():
            break
        job = store.read(job_id)
        if job is None:
            yield "event: gone\ndata: {}\n\n"
            break
        payload = json.dumps(public(job))
        now = time.monotonic()
        if payload != last:
            yield f"event: update\ndata: {payload}\n\n"
            last, last_sent = payload, now
        elif now - last_sent > 15:
            yield ": keep-alive\n\n"
            last_sent = now
        if job.get("status") in FINAL:
            break
        await asyncio.sleep(0.5)


def _sse(job_id: str, request: Request) -> StreamingResponse:
    require_job(job_id)
    return StreamingResponse(_events(job_id, request), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@app.get("/jobs/{job_id}")
async def get_job(job_id: str, request: Request):
    if "text/event-stream" in request.headers.get("accept", ""):
        return _sse(job_id, request)
    return public(require_job(job_id))


@app.get("/jobs/{job_id}/events")
async def job_events(job_id: str, request: Request) -> StreamingResponse:
    return _sse(job_id, request)


@app.post("/jobs/{job_id}/retry")
def retry_job(job_id: str) -> dict:
    job = require_job(job_id)
    if job.get("status") != "error":
        raise ApiError(409, "not_failed", "Only failed jobs can be retried.")
    job = store.update(job_id, status="queued", stage="queued", progress=0.0, error=None, eta_seconds=None, detail=None,
                       resume=True) or job
    try:
        QUEUE.enqueue(job_id)
    except Exception:
        store.update(job_id, status="error", stage="error", error="Queue unavailable. Retry this job.")
        raise ApiError(503, "QUEUE_UNAVAILABLE", "Audio queue unavailable.")
    return public(job)


@app.post("/jobs/{job_id}/duplicate")
async def duplicate(job_id: str) -> dict:
    """Re-run the same source with the same model and options as a brand-new job."""
    require_job(job_id)
    new_id = await asyncio.to_thread(pipeline.duplicate_job, job_id)
    if not new_id:
        raise ApiError(404, "not_found", "Nothing to duplicate — the source file is gone.")
    return public(store.read(new_id) or {})


@app.delete("/jobs/{job_id}")
def delete_job(job_id: str) -> JSONResponse:
    job = require_job(job_id)
    if job.get("status") in {"running", "queued"}:
        store.request_cancel(job_id)
        return JSONResponse({"ok": True, "status": "cancelling"}, status_code=202)
    store.remove(job_id)
    return JSONResponse({"ok": True, "status": "deleted"})


def stem_file(job_id: str, stem: str, fmt: str) -> Path:
    folder = store.job_dir(job_id)
    wav = folder / "mix.wav" if stem == "mix" else folder / "stems" / f"{stem}.wav"
    if fmt == "wav":
        return wav
    out = wav.with_suffix(f".{fmt}")
    if not out.exists():
        pipeline.encode(wav, out, fmt)
    return out


@app.get("/jobs/{job_id}/stems/{stem}")
async def get_stem(job_id: str, stem: str, format: str = "wav", download: int = 0) -> FileResponse:
    job = require_job(job_id, done=True)
    require_name(job, stem)
    require_format(format)
    path = await run_in_threadpool(stem_file, job_id, stem, format)
    filename = f"{safe_base(job)} - {stem}.{format}" if download else None
    return FileResponse(path, media_type=FORMATS[format], filename=filename)


@app.get("/jobs/{job_id}/mix")
async def get_mix(job_id: str, format: str = "wav") -> FileResponse:
    require_job(job_id, done=True)
    require_format(format)
    path = await run_in_threadpool(stem_file, job_id, "mix", format)
    return FileResponse(path, media_type=FORMATS[format])


@app.get("/jobs/{job_id}/peaks/{name}")
def get_peaks(job_id: str, name: str) -> FileResponse:
    job = require_job(job_id, done=True)
    require_name(job, name, allow_mix=True)
    return FileResponse(store.job_dir(job_id) / "peaks" / f"{name}.json", media_type="application/json")


@app.get("/jobs/{job_id}/metadata")
def get_metadata(job_id: str) -> dict:
    require_job(job_id)
    try:
        return pipeline.job_metadata(job_id)
    except Exception as exc:
        raise ApiError(500, "metadata_failed", str(exc)[:300]) from exc


@app.get("/jobs/{job_id}/art")
def get_art(job_id: str) -> FileResponse:
    require_job(job_id)
    path = pipeline.extract_art(job_id)
    if not path:
        raise ApiError(404, "no_art", "No embedded cover art in the source file.")
    return FileResponse(path, media_type="image/jpeg", filename=f"{safe_base(require_job(job_id))} - cover.jpg")


class LyricsRequest(BaseModel):
    job_id: str | None = None
    artist: str | None = None
    title: str | None = None
    q: str | None = None
    duration: float | None = None


@app.post("/lyrics")
async def lyrics(body: LyricsRequest) -> dict:
    raise ApiError(403, "LYRICS_DISABLED", "Online lyrics lookup is disabled in the local edition. Use local transcription.")


class SttRequest(BaseModel):
    stem: str | None = None
    model: str = Field("tiny", pattern="^(tiny|base|small)$")
    language: str | None = Field(None, max_length=4)


@app.post("/jobs/{job_id}/stt")
async def stt(job_id: str, body: SttRequest) -> dict:
    job = require_job(job_id, done=True)
    if body.stem:
        require_name(job, body.stem, allow_mix=True)
    try:
        return await run_in_threadpool(pipeline.stt, job_id, body.stem, body.model, body.language)
    except pipeline.PipelineError as exc:
        raise ApiError(422, "stt_failed", str(exc)) from exc
    except Exception as exc:
        log.exception("stt failed")
        raise ApiError(500, "stt_failed", "Local transcription failed; check worker logs and model availability.") from exc


@app.get("/jobs/{job_id}/stt/{name}")
def get_stt(job_id: str, name: str) -> FileResponse:
    require_job(job_id)
    if not re.match(r"^[a-z_]{2,16}\.(json|lrc)$", name):
        raise ApiError(400, "invalid_name", "Use <stem>.json or <stem>.lrc.")
    path = store.job_dir(job_id) / "stt" / name
    if not path.exists():
        raise ApiError(404, "no_stt", "Nothing transcribed yet. POST /jobs/{id}/stt first.")
    return FileResponse(path, media_type="application/json" if name.endswith(".json") else "text/plain")


@app.get("/jobs/{job_id}/beats")
def get_beats(job_id: str):
    require_job(job_id, done=True)
    path = store.job_dir(job_id) / "beats.json"
    if not path.exists():
        return {"bpm": None, "beats": []}
    return FileResponse(path, media_type="application/json")


@app.get("/jobs/{job_id}/download.zip")
def download_zip(job_id: str, format: str = "wav", include: str = "stems", stems: str = "") -> FileResponse:
    job = require_job(job_id, done=True)
    parts = {p for p in include.split(",") if p in {"stems", "midi"}} or {"stems"}
    require_format(format)
    folder = store.job_dir(job_id)
    allowed_stems = set(job["result"]["stems"])
    selected = set(stems.split(",")) if stems else allowed_stems
    if not selected <= allowed_stems:
        raise ApiError(422, "invalid_stems", "Unknown stem selection.")
    midi_files = sorted((folder / "midi").glob("*.mid")) if (folder / "midi").exists() else []
    if parts == {"midi"} and not midi_files:
        raise ApiError(404, "no_midi", "Nothing transcribed yet. POST /midi first.")
    base = safe_base(job)
    fd, tmp_name = tempfile.mkstemp(suffix=".zip", dir=folder)
    Path(tmp_name).unlink(missing_ok=True)
    tmp = Path(tmp_name)
    with zipfile.ZipFile(tmp, "w", zipfile.ZIP_STORED) as zf:
        if "stems" in parts:
            for stem in job["result"]["stems"]:
                if stem not in selected:
                    continue
                zf.write(stem_file(job_id, stem, format), f"{base}/{stem}.{format}")
        if "midi" in parts:
            for mid in midi_files:
                zf.write(mid, f"{base}/midi/{mid.name}")
    label = "-".join(sorted(parts))
    return FileResponse(tmp, media_type="application/zip", filename=f"{base} - {label}.zip", background=BackgroundTask(tmp.unlink, missing_ok=True))


class RenderRequest(BaseModel):
    stems: dict[str, float] = Field(..., description="stem name -> gain in dB; omit a stem to mute it")
    semitones: float = Field(0, ge=-12, le=12)
    tempo: float = Field(1.0, ge=0.5, le=2.0)
    format: str = "wav"


@app.post("/jobs/{job_id}/render")
async def render(job_id: str, body: RenderRequest) -> FileResponse:
    job = require_job(job_id, done=True)
    require_format(body.format)
    if not body.stems:
        raise ApiError(422, "nothing_to_render", "Send at least one stem.")
    for name, gain in body.stems.items():
        require_name(job, name)
        if not -60 <= gain <= 12:
            raise ApiError(422, "invalid_gain", "Gains must be between -60 and +12 dB.")
    try:
        path = await run_in_threadpool(pipeline.render_mix, job_id, body.stems, body.semitones, body.tempo, body.format)
    except pipeline.PipelineError as exc:
        raise ApiError(422, "render_failed", str(exc)) from exc
    return FileResponse(path, media_type=FORMATS[body.format], filename=f"{safe_base(job)} - mix.{body.format}", background=BackgroundTask(path.unlink, missing_ok=True))


class MidiRequest(BaseModel):
    job_id: str
    stem: str
    onset: float = Field(0.5, ge=0.05, le=0.95)
    frame: float = Field(0.3, ge=0.05, le=0.95)
    min_note_ms: float = Field(58.0, ge=10, le=1000)
    min_hz: float | None = Field(None, ge=10, le=8000)
    max_hz: float | None = Field(None, ge=20, le=12000)
    pitch_bends: bool = False


@app.post("/midi")
async def create_midi(body: MidiRequest) -> dict:
    job = require_job(body.job_id, done=True)
    require_name(job, body.stem, allow_mix=True)
    options = body.model_dump(exclude={"job_id", "stem"})
    try:
        meta = await run_in_threadpool(pipeline.transcribe, body.job_id, body.stem, options)
    except pipeline.PipelineError as exc:
        raise ApiError(422, "transcription_failed", str(exc)) from exc
    except Exception as exc:
        log.exception("transcription failed")
        raise ApiError(500, "transcription_failed", "Basic Pitch failed; check the local model installation.") from exc
    return {**meta, "url": f"/jobs/{body.job_id}/midi/{body.stem}.mid"}


@app.get("/jobs/{job_id}/midi/{stem}.mid")
def get_midi(job_id: str, stem: str, download: int = 0) -> FileResponse:
    job = require_job(job_id)
    path = store.job_dir(job_id) / "midi" / f"{stem}.mid"
    if not NAME_RE.match(stem) or not path.exists():
        raise ApiError(404, "no_midi", f"'{stem}' hasn't been transcribed yet.")
    return FileResponse(path, media_type="audio/midi", filename=f"{safe_base(job)} - {stem}.mid" if download else None)


@app.post("/convert")
async def convert(file: UploadFile = File(...), bitrate: str = Form("256k")) -> FileResponse:
    if not re.match(r"^(128|192|256|320)k$", bitrate):
        raise ApiError(400, "invalid_bitrate", "bitrate must be 128k, 192k, 256k or 320k.")
    tmpdir = Path(tempfile.mkdtemp(prefix="convert-", dir=settings.data_dir))
    src, dst = tmpdir / "input.wav", tmpdir / "output.mp3"
    try:
        await save_upload(file, src)
        await run_in_threadpool(pipeline.encode_mp3, src, dst, bitrate)
    except pipeline.PipelineError as exc:
        shutil.rmtree(tmpdir, ignore_errors=True)
        raise ApiError(422, "convert_failed", str(exc)) from exc
    except Exception:
        shutil.rmtree(tmpdir, ignore_errors=True)
        raise
    name = Path(file.filename or "mixdown").stem + ".mp3"
    return FileResponse(dst, media_type="audio/mpeg", filename=name, background=BackgroundTask(shutil.rmtree, tmpdir, ignore_errors=True))

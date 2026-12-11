# Architecture

```
browser
  │  marketing / docs / auth        /workspace /studio (app shell)
  ▼
Next.js (Node runtime)
  ├─ /api/worker/[...path]   allowlist + ownership + self-heal proxy
  ├─ /api/worker-status      supervisor state (distinguishes starting vs offline)
  ├─ /api/status             db + worker + supervisor truth
  ├─ /api/me, /api/me/jobs, /api/me/keys, /api/keys/verify
  └─ /api/health
  │  private network (or loopback in single-host dev)
  ▼
FastAPI worker  (uvicorn, spawned by the supervisor or docker-compose)
  ├─ separation queue   Demucs (subprocess, progress parsed from stdout)
  ├─ fast pool          Basic Pitch · faster-whisper · ffmpeg render
  └─ DATA_DIR/jobs/<id>/  input · mix.wav · stems/ · peaks/ · midi/ · stt/ · job.json
        ▲
        └─ RQ + Valkey (optional; REDIS_URL) — otherwise in-process queue
```

## Ownership model
- Signed-in: `user_jobs(userId, jobId)`.
- Guest: opaque `lyrista_guest` httpOnly cookie → `guest_jobs(guestId, jobId)`.
- Every job-scoped proxy call is checked server-side. Job ids are never trusted as capability tokens.

## Worker lifecycle
1. Request hits any `/api/worker/*` route or `/api/status`.
2. `ensureWorker()` probes `/health` over TCP.
3. Online → return immediately.
4. Down → bootstrap venv if missing (`uv venv` + pinned wheels), then spawn uvicorn, then poll health.
5. State is cached per server process and mirrored to `DATA_DIR/worker-state.json`.

State: `online` · `starting` · `bootstrap` · `error` · `disabled` (`WORKER_AUTOSTART=false`).

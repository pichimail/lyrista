# Changelog

## 2.2.2 — worker logging + MIDI fix
- Worker output now goes to `DATA_DIR/worker.log` (a real fd) instead of a Node pipe. Basic Pitch
  writes progress to fd 1 at the OS level, and a detached pipe made transcription fail with
  `BrokenPipeError`. `/api/worker-status` tails the file.
- `ensureWorker` is non-blocking: callers get `starting`/`bootstrap` immediately, so the Workspace
  shows real progress instead of flashing "offline".
- Fixed the banner logic — it previously equated "health not loaded yet" with "offline".

## 2.2.1 — worker self-healing, API security
- **Worker supervisor** (`src/lib/worker-supervisor.ts`): the web app now boots the Python worker
  itself — venv bootstrap via `uv`, then uvicorn — instead of showing a permanent "worker offline"
  banner. `WORKER_AUTOSTART`, `WORKER_VENV`, `WORKER_URL` control it. The venv lives outside the
  project tree so bundlers never trace it.
- `/api/worker-status` distinguishes `starting` / `bootstrap` / `error` with the supervisor log, so
  the Workspace says "Starting audio worker…" instead of a dead end.
- **Proxy security**: route allowlist (unknown paths 404, never proxied) and job ownership for
  signed-in (`user_jobs`) and guest (`guest_jobs`) sessions. Cross-account read/download/delete → 404.
- Job engine: `duplicate`, stage-resumable `retry`, stuck-job recovery (`STUCK_SECONDS`), separation
  concurrency setting (`MAX_CONCURRENT`), fast pool for MIDI/STT/render.
- Multi-resolution waveform peaks (1600 + 400 buckets).
- Docs: FEATURE_INVENTORY, BUILD_COMPARISON, PRODUCTION_AUDIT, ARCHITECTURE, API_AUTHENTICATION,
  PLUGIN_ARCHITECTURE, WORKER_TROUBLESHOOTING, SECURITY, DEPLOYMENT, PERFORMANCE, TEST_REPORT, MODELS
  plus six copy-paste integration prompts.

## 2.2.0
URL import on by default (yt-dlp + deno), LRCLIB lyrics with BYOK, faster-whisper word-timed STT,
metadata + cover art, settings sheet (accents, reduce motion, 200% boost, BYOK, API keys), Studio
plugin rack + master analyser, OLED token set, integration docs.

## 2.1.0
Separation options (isolate, passes, overlap, range, batch), tunable MIDI, mix render, beat grid,
EBU R128 loudness, FLAC.

## 2.0.0
Workspace, Studio, worker, Docker Compose, public API.

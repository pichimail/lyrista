# Backend & technology integration prompts

How to fold Lyrista's backend into other products. Deployed base: `NEXT_PUBLIC_SITE_URL` + `/api/worker`.
Repo: `https://github.com/pichimail/lyrista` (MIT).

## Music players / apps
- `POST /api/worker/jobs` (multipart file or url) → `GET /api/worker/jobs/{id}/events` (SSE) → stems at
  `/api/worker/jobs/{id}/stems/{stem}?format=mp3` with Range support. Add solo/mute/gain client-side;
  offer "karaoke" via `POST /jobs/{id}/render` with vocals at −60 dB.
- Lyrics panel: `POST /api/worker/lyrics { job_id }` (LRCLIB) or BYOK endpoint; STT karaoke:
  `POST /api/worker/jobs/{id}/stt`.

## AI music creators
- Chain: separate (`htdemucs_6s`) → MIDI per stem (`/midi`) → STT word timings (`/stt`) → re-render a
  custom mix (`/render` with pitch/tempo). Cover art and tags: `/metadata`, `/art`.

## DAW builders
- Import stems as clips (`?job=` in Studio, or fetch stems and decode with WebAudio), MIDI via
  `@tonejs/midi`, then arrange on a Tone.js timeline; export offline WAV/MP3. See `content/docs/integrations.mdx`
  for copy-paste prompts.

## Self-hosting / forks
- `docker compose up --build` runs web + worker + RQ + valkey + postgres. GPU: `TORCH_VARIANT=cu121`
  build arg + NVIDIA device reservation. Hugging Face Spaces: copy `worker/`, use
  `worker/huggingface/README.md` as the Space README (sdk: docker, app_port 8000), then set
  `WORKER_URL` on the web app.

## Auth / keys
- `REQUIRE_API_KEY=true` on web makes `/api/worker/*` require `Authorization: Bearer lyr_…`.
  Keys: Settings → API keys (sha256 at rest). Verify: `POST /api/keys/verify`.

## Model swap
- `DEMUCS_DEFAULT_MODEL`; add pretrained models in `worker/app/config.py` `MODELS`.
- STT size: `model: tiny|base|small` in the `/stt` body; weights download from Hugging Face on first use.

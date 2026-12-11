# Lyrista

Self-hosted AI music studio. **Demucs** splits a track into stems, **Basic Pitch** writes MIDI, a **browser DAW** puts it back together. Open-source models running on your own hardware — no paid APIs, no mocks.

```
browser ──▶ Next.js (web) ──/api/worker/*──▶ FastAPI worker ──▶ Redis/RQ (optional)
             ├─ marketing, docs, blog, auth     ├─ Demucs · Basic Pitch · librosa
             └─ PostgreSQL                      └─ ffmpeg · yt-dlp · DATA_DIR/jobs/<id>
```

## Quick start

```bash
docker compose up --build
# → http://localhost:3000/workspace
```

The first build bakes `htdemucs_ft` weights (~320 MB) into the worker image.

## New in 2.2

- **URL import** works by default: direct media links download straight to the worker; YouTube and
  similar sites go through yt-dlp with a deno JS runtime (`YTDLP_JS_RUNTIME`, set in the Dockerfile).
  Disable with `ENABLE_YTDLP=false`.
- **Lyrics**: `POST /lyrics` proxies LRCLIB (open, keyless) using the file's own tags; BYOK override in Settings.
- **Speech-to-text**: `POST /jobs/{id}/stt` runs faster-whisper with word timestamps → `.json` + `.lrc`.
  Measured: 7.5 s for 30 s of vocals on 4 vCPU (`tiny`, int8).
- **Metadata & art**: `GET /jobs/{id}/metadata` (ffprobe) and `/jobs/{id}/art` (embedded cover → JPEG).
- **Settings** (avatar menu): accent themes, reduce motion, 200% volume, BYOK keys, API keys.
- **Studio**: plugin rack per track + master spectrum visualiser.
- Docs: `content/docs/integrations.mdx`, `PROMPTS.md`, `INTEGRATION.md`.

## Environment

| Var (web) | Default | |
| --- | --- | --- |
| `WORKER_URL` | `http://127.0.0.1:8000` | proxy target |
| `WORKER_AUTOSTART` | `true` | `false` disables the supervisor |
| `WORKER_VENV` | `$HOME/.lyrista-worker-venv` | venv the supervisor uses/creates |
| `DATABASE_URL` | — | PostgreSQL |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | canonical URLs |
| `REQUIRE_API_KEY` | unset | require `Bearer lyr_…` on `/api/worker/*` |
| `COOKIE_SECURE` | auto | force `Secure` cookies |

Worker vars, plus troubleshooting: `WORKER_TROUBLESHOOTING.md`.

## Measured performance (this repo, 4 vCPU, no GPU, 30 s clip)

| Step | Time |
| --- | --- |
| `htdemucs_6s` separation (6 stems) | 20.3 s |
| `htdemucs` separation | 22.4 s model · 34.7 s end-to-end |
| `htdemucs`, 2 passes, vocals + instrumental | 40.9 s |
| `htdemucs_ft` separation | 103.7 s (separate run, same machine class) |
| Basic Pitch, bass stem | 0.62 s (141 notes) |
| Mix render, 6 stems | 0.24 s |

## What's adjustable

- **Separation:** model, `two_stems` (isolate), `shifts` (1–5 passes), `overlap`, `start`/`end`, batch upload.
- **MIDI:** `onset`, `frame`, `min_note_ms`, `pitch_bends`, `min_hz`/`max_hz`.
- **Mix render:** per-stem gain, pitch ±12 st, tempo 0.5–2×, WAV/FLAC/MP3.
- **Analysis on every job:** BPM, beat grid, key + confidence, LUFS, true peak.
- **Studio:** EQ, compressor, reverb/delay sends, master limiter + meter, clip gain/fades/reverse, markers, metronome, session files, 16/24-bit, loop-range, normalized and MIDI export.

## Local development (no Docker)

```bash
# Worker — Python 3.10 so Basic Pitch uses the TFLite runtime
uv venv .venv --python 3.10
uv pip install --python .venv/bin/python --index-strategy unsafe-best-match \
  --extra-index-url https://download.pytorch.org/whl/cpu \
  "torch==2.3.1+cpu" "torchaudio==2.3.1+cpu" -r worker/requirements.txt
PYTHON=.venv/bin/python DATA_DIR=./data worker/scripts/dev.sh start   # stop | status

# Web
cp .env.example .env            # set DATABASE_URL
npm install
npx drizzle-kit push
npm run dev                     # or: npm run build && npm start
```

Without `REDIS_URL` the worker runs jobs in-process on one background thread. ffmpeg is taken from `FFMPEG_BIN`, then `PATH`, then the static binary bundled with `imageio-ffmpeg`.

## Environment variables

### Web

| Variable | Default | |
| --- | --- | --- |
| `DATABASE_URL` | — | PostgreSQL |
| `WORKER_URL` | `http://127.0.0.1:8000` | Proxy target for `/api/worker/*` |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | Canonical URLs, sitemap, RSS |
| `COOKIE_SECURE` | auto (`x-forwarded-proto`) | Force `Secure` session cookies |

### Worker

| Variable | Default | |
| --- | --- | --- |
| `DATA_DIR` | `./data` | Job files + state (`jobs/<id>/job.json`) |
| `REDIS_URL` | empty | Enable RQ (falls back to in-process if unreachable) |
| `DEMUCS_DEFAULT_MODEL` | `htdemucs_ft` | `htdemucs_ft`, `htdemucs`, `htdemucs_6s` |
| `DEVICE` | `auto` | `auto`, `cpu`, `cuda` |
| `MAX_DURATION_SECONDS` | `600` | Longer audio is truncated (reported as `truncated`) |
| `MAX_UPLOAD_MB` | `200` | |
| `ENABLE_YTDLP` | `false` | URL import |
| `JOB_TTL_HOURS` | `48` | Auto-delete finished jobs |
| `MP3_BITRATE` | `256k` | |
| `CORS_ORIGINS` | `*` | Only if browsers call the worker directly |
| `FFMPEG_BIN` | auto | |

Build args for `worker/Dockerfile`: `TORCH_VARIANT` (`cpu` / `cu121`), `PRELOAD_MODELS` (comma list).

## Swapping models

- Default: set `DEMUCS_DEFAULT_MODEL`.
- Add a pretrained Demucs model: add it to `MODELS` in `worker/app/config.py` (stem list + bag size). The UI reads the list from `/health`.
- GPU: `docker compose build --build-arg TORCH_VARIANT=cu121 worker rq-worker`, then uncomment the `deploy` block in `docker-compose.yml`. CUDA OOM retries on CPU automatically.

## Deploy

### Docker host
`docker compose up -d --build`. Keep the worker internal; expose only `web` (port 3000) behind HTTPS and set `COOKIE_SECURE=true`.

### Hugging Face Spaces (free CPU worker)
1. Create a **Docker** Space.
2. Copy `worker/*` into it and use `worker/huggingface/README.md` as the Space `README.md` (`sdk: docker`, `app_port: 8000`).
3. Push; the build bakes `htdemucs_ft`.
4. Run the web app anywhere with `WORKER_URL=https://<user>-<space>.hf.space`.

Free Spaces have 2 vCPU / 16 GB, sleep when idle and have ephemeral disk. The worker has no auth — keep `ENABLE_YTDLP=false` on public Spaces.

## Project layout

```
src/app/(site)/      marketing, docs (MDX), blog, auth, legal, status
src/app/(app)/       /workspace and /studio (app shell, no site chrome)
src/app/api/         worker proxy, status, account job sync
src/components/      kit (Radix-based UI), audio, workspace, studio
content/             docs + blog MDX
worker/              FastAPI + pipeline + Dockerfile
```

See `ROUTES.md` for every route and `LICENSES.md` for every dependency and model license.

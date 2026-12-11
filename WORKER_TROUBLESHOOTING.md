# Worker troubleshooting

## "Checking audio worker…" then "Starting audio worker…"
Normal. The supervisor is probing, then booting the worker. It never reports "offline" during this.
First start installs Python 3.10, torch (CPU), Demucs, Basic Pitch and faster-whisper (about 15 s with
a warm `uv` cache, minutes on the first ever run). `/api/worker-status` streams progress in `log`.

If it goes straight to "The audio worker couldn't start", read `supervisor.log` in `/api/status`.

## "The audio worker couldn't start: …"
The supervisor ran and failed. Read `supervisor.log` from `/api/status`. Common causes:
| Cause | Fix |
| --- | --- |
| `python3` / `pip` unavailable | install Python 3.10+, or set `WORKER_VENV` to an existing venv |
| torch download blocked | allow `download.pytorch.org`, or pre-install and set `WORKER_VENV` |
| port 8000 already bound | change `WORKER_URL` port, or stop the other process |
| no write access to `DATA_DIR` | set `DATA_DIR` to a writable path |

## Manual start
```bash
docker compose up --build          # recommended
# or
PYTHON=.venv/bin/python worker/scripts/dev.sh start   # stop | status
```

## Environment
| Var | Default | Purpose |
| --- | --- | --- |
| `WORKER_URL` | `http://127.0.0.1:8000` | what the proxy calls |
| `WORKER_AUTOSTART` | `true` | `false` disables the supervisor |
| `WORKER_VENV` | `$HOME/.lyrista-worker-venv` | venv used by the supervisor (kept outside the project tree) |
| `ENABLE_YTDLP` | `true` | URL import |
| `YTDLP_JS_RUNTIME` | `/tmp/deno/deno` in Docker | JS runtime for YouTube extraction |
| `DEMUCS_DEFAULT_MODEL` | `htdemucs` | fast default; `htdemucs_ft` for finals |
| `MAX_CONCURRENT` | `1` | separation concurrency (RQ path) |
| `STUCK_SECONDS` | `1800` | stuck-job threshold |
| `DATA_DIR` | `./worker/data` | job storage |
| `JOB_TTL_HOURS` | `48` | auto-delete |
| `FFMPEG_BIN` / `FFPROBE_BIN` | auto | explicit binary paths |

The venv lives **outside** the project tree (`$HOME/.lyrista-worker-venv`) so bundlers never trace it.

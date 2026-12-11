# Deployment

## Docker (single host, recommended)
```bash
git clone <repo> && cd lyrista
docker compose up --build -d
# web :3000 · worker :8000 (internal) · rq-worker · valkey · postgres
```
`ENABLE_YTDLP=true` and `YTDLP_JS_RUNTIME=/usr/local/bin/deno` are set for both worker services by
default, so URL import works. The Deno binary is installed in `worker/Dockerfile`.

Behind HTTPS set `COOKIE_SECURE=true` and `NEXT_PUBLIC_SITE_URL`. Keep the worker off the public
internet; only `web` needs a published port.

## Single host, no Docker
```bash
# worker — supervisor installs this automatically, or:
uv venv "$HOME/.lyrista-worker-venv" --python 3.10
uv pip install --python "$HOME/.lyrista-worker-venv/bin/python" \
  --extra-index-url https://download.pytorch.org/whl/cpu \
  "torch==2.3.1+cpu" "torchaudio==2.3.1+cpu" -r worker/requirements.txt
WORKER_VENV="$HOME/.lyrista-worker-venv" ENABLE_YTDLP=true YTDLP_JS_RUNTIME=/tmp/deno/deno \
  worker/scripts/dev.sh start

# web
npm ci && npx drizzle-kit push && npm run build && npm start
```
With `WORKER_AUTOSTART` on (default) you can skip the manual worker start entirely.

## Hugging Face Spaces (free CPU worker)
Copy `worker/` into a Docker Space, use `worker/huggingface/README.md` as the Space README
(`sdk: docker`, `app_port: 8000`), push, then point the web app at it with `WORKER_URL`.
2 vCPU / 16 GB, sleeps when idle, ephemeral disk. No auth — keep `ENABLE_YTDLP=false` on a public Space.

## GPU
`docker compose build --build-arg TORCH_VARIANT=cu121 worker rq-worker`, then uncomment the NVIDIA
device reservation in `docker-compose.yml`. GPU deployment is documented but **not verified here**
(this environment has no GPU).

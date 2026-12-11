---
title: Lyrista Worker
colorFrom: red
colorTo: gray
sdk: docker
app_port: 8000
pinned: false
license: mit
---

# Lyrista audio worker

FastAPI + Demucs + Basic Pitch. Point a Lyrista web app at this Space with `WORKER_URL=https://<user>-<space>.hf.space`.

- `GET /health` — device, queue, models
- `POST /jobs` — multipart `file`, `model`
- OpenAPI: `/docs`

Free CPU tier: in-process queue, ephemeral disk, jobs deleted after 48 h. No auth — keep `ENABLE_YTDLP` off.

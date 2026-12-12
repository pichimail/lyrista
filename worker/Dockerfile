# syntax=docker/dockerfile:1.7
# Lyrista audio worker — FastAPI + Demucs + Basic Pitch + librosa + ffmpeg + yt-dlp.
# Python 3.10 so Basic Pitch uses the lightweight TFLite runtime on Linux.

FROM mwader/static-ffmpeg:7.1 AS ffmpeg

FROM node:22-bookworm-slim AS js

FROM python:3.10-slim-bookworm

# cpu (default, ~200 MB) or e.g. cu121 for NVIDIA GPUs.
ARG TORCH_VARIANT=cpu
# Comma-separated Demucs models baked into the image (empty = download on first job).
ARG PRELOAD_MODELS=htdemucs

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    DATA_DIR=/data \
    TORCH_HOME=/models/torch \
    DEVICE=cpu \
    ENABLE_YTDLP=false \
    PORT=8000

COPY --from=ffmpeg /ffmpeg /ffprobe /usr/local/bin/
COPY --from=js /usr/local/bin/node /usr/local/bin/node
ENV YTDLP_JS_RUNTIME=/usr/local/bin/node
RUN apt-get update \
 && apt-get install -y --no-install-recommends libsndfile1 \
 && rm -rf /var/lib/apt/lists/* \
 && useradd --create-home --uid 1000 worker \
 && mkdir -p /data /models/torch

WORKDIR /app
COPY requirements.txt .
RUN if [ "$(uname -m)" = "aarch64" ]; then pip install torch==2.3.1 torchaudio==2.3.1; else pip install --index-url "https://download.pytorch.org/whl/${TORCH_VARIANT}" torch==2.3.1 torchaudio==2.3.1; fi \
 && pip install -r requirements.txt

RUN if [ -n "$PRELOAD_MODELS" ]; then \
      for m in $(echo "$PRELOAD_MODELS" | tr ',' ' '); do \
        python -c "from demucs.pretrained import get_model; get_model('$m')"; \
      done; \
    fi

RUN python -c "from faster_whisper.utils import download_model; download_model('tiny', output_dir='/models/whisper/tiny')"
COPY app ./app
RUN chown -R worker:worker /app /data /models
USER worker

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD python -c "import urllib.request,os; urllib.request.urlopen(f'http://127.0.0.1:{os.environ.get(\"PORT\",\"8000\")}/health', timeout=4)"
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT} --proxy-headers"]

"""Runtime configuration, read once from environment variables."""
from __future__ import annotations

import os
import shutil
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path


def _bool(name: str, default: bool) -> bool:
    value = os.getenv(name)
    return default if value is None else value.strip().lower() in {"1", "true", "yes", "on"}


# Demucs model catalogue. "bag" = number of sub-models (one progress bar each).
MODELS: dict[str, dict] = {
    "htdemucs_ft": {"label": "4 stems · fine-tuned", "stems": ["vocals", "drums", "bass", "other"], "bag": 4},
    "htdemucs_6s": {"label": "6 stems · guitar + piano", "stems": ["vocals", "drums", "bass", "guitar", "piano", "other"], "bag": 1},
    "htdemucs": {"label": "4 stems · fast", "stems": ["vocals", "drums", "bass", "other"], "bag": 1},
}


@dataclass(frozen=True)
class Settings:
    data_dir: Path = field(default_factory=lambda: Path(os.getenv("DATA_DIR", "./data")).resolve())
    redis_url: str = field(default_factory=lambda: os.getenv("REDIS_URL", "").strip())
    default_model: str = field(default_factory=lambda: os.getenv("DEMUCS_DEFAULT_MODEL", "htdemucs"))
    max_duration: int = field(default_factory=lambda: int(os.getenv("MAX_DURATION_SECONDS", "600")))
    max_upload_mb: int = field(default_factory=lambda: int(os.getenv("MAX_UPLOAD_MB", "200")))
    enable_ytdlp: bool = False  # arbitrary remote imports disabled in the local foundation
    device: str = field(default_factory=lambda: "cpu")
    ytdlp_js_runtime: str | None = field(default_factory=lambda: os.getenv("YTDLP_JS_RUNTIME", "") or None)
    job_ttl_hours: int = field(default_factory=lambda: int(os.getenv("JOB_TTL_HOURS", "48")))
    mp3_bitrate: str = field(default_factory=lambda: os.getenv("MP3_BITRATE", "256k"))
    max_concurrent: int = field(default_factory=lambda: max(1, int(os.getenv("MAX_CONCURRENT", "1"))))
    stuck_seconds: int = field(default_factory=lambda: int(os.getenv("STUCK_SECONDS", "1800")))
    cors_origins: list[str] = field(
        default_factory=lambda: [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",") if o.strip()]
    )


settings = Settings()
if settings.default_model not in MODELS:
    raise RuntimeError(f"DEMUCS_DEFAULT_MODEL must be one of {', '.join(MODELS)}")


@lru_cache(maxsize=1)
def ffmpeg_bin() -> str:
    """FFMPEG_BIN > ffmpeg on PATH > the static binary shipped with imageio-ffmpeg."""
    explicit = os.getenv("FFMPEG_BIN")
    if explicit:
        return explicit
    found = shutil.which("ffmpeg")
    if found:
        return found
    try:
        import imageio_ffmpeg

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:  # pragma: no cover - reported by /health
        return "ffmpeg"


@lru_cache(maxsize=1)
def detect_device() -> str:
    if settings.device in {"cpu", "cuda"}:
        return settings.device
    try:
        import torch

        return "cuda" if torch.cuda.is_available() else "cpu"
    except Exception:  # pragma: no cover
        return "cpu"


@lru_cache(maxsize=1)
def ffprobe_bin() -> str | None:
    """A real ffprobe when present (FFPROBE_BIN, PATH, Docker image), else None — callers fall back to ffmpeg parsing."""
    explicit = os.getenv("FFPROBE_BIN")
    if explicit:
        return explicit
    found = shutil.which("ffprobe")
    return found or None

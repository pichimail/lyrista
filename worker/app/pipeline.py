"""The real audio pipeline: normalize (ffmpeg) -> separate (Demucs) -> analyze (librosa + EBU R128) -> peaks + MP3.
On demand: transcription (Basic Pitch -> pretty_midi) and mix rendering (ffmpeg: gains, pitch, tempo)."""
from __future__ import annotations

import json
import logging
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from collections import deque
from pathlib import Path

import numpy as np
import soundfile as sf

from . import store
from .config import MODELS, detect_device, ffmpeg_bin, ffprobe_bin, settings

log = logging.getLogger("lyrista.pipeline")


class PipelineError(Exception):
    """Expected, user-facing failure. `code` is stable; `message` is short and safe to show."""

    def __init__(self, message: str, code: str = "PROCESSING_FAILED") -> None:
        super().__init__(message)
        self.code = code


class Cancelled(Exception):
    pass


class CudaOutOfMemory(Exception):
    pass


# ----------------------------------------------------------------- helpers

INPUT_OPTIONS = ["-protocol_whitelist", "file,pipe", "-format_whitelist", "wav,mp3,flac,ogg,mov,matroska,webm,aac,aiff,asf,avi,mpeg,mpegts,ac3,eac3,amr,caf,opus"]

def _ffmpeg(*args: str, timeout: int = 1800) -> None:
    safe_args = [item for arg in args for item in ([*INPUT_OPTIONS, arg] if arg == "-i" else [arg])]
    proc = subprocess.run([ffmpeg_bin(), "-hide_banner", "-nostdin", "-loglevel", "error", "-y", *safe_args], capture_output=True, text=True, timeout=timeout)
    if proc.returncode != 0:
        msg = proc.stderr.strip()
        if "matches no streams" in msg or "does not contain any stream" in msg:
            raise PipelineError("No audio stream found in that file.")
        if "Invalid data found" in msg:
            raise PipelineError("ffmpeg couldn't decode that file. Is it really audio?")
        raise PipelineError(f"ffmpeg failed: {msg[-300:] or 'unknown error'}")


def probe_duration(src: Path) -> float | None:
    proc = subprocess.run([ffmpeg_bin(), "-hide_banner", "-nostdin", *INPUT_OPTIONS, "-i", str(src)], capture_output=True, text=True, timeout=60)
    m = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", proc.stderr)
    return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3)) if m else None


def normalize(src: Path, dst: Path, start: float | None = None, end: float | None = None) -> float:
    """Any container/codec -> 44.1 kHz stereo 16-bit WAV. Optional [start, end) range; capped at MAX_DURATION_SECONDS."""
    limit = float(settings.max_duration)
    if end is not None:
        limit = min(limit, max(0.0, end - (start or 0.0)))
    args: list[str] = []
    if start:
        args += ["-ss", f"{start:.3f}"]
    args += ["-i", str(src), "-vn", "-map", "0:a:0", "-ac", "2", "-ar", "44100", "-t", f"{limit:.3f}", "-c:a", "pcm_s16le", str(dst)]
    _ffmpeg(*args)
    info = sf.info(str(dst))
    if info.frames < info.samplerate:
        raise PipelineError("That range has less than one second of readable audio.")
    return info.frames / info.samplerate


def encode(src: Path, dst: Path, fmt: str, bitrate: str | None = None) -> Path:
    if fmt == "mp3":
        codec = ["-codec:a", "libmp3lame", "-b:a", bitrate or settings.mp3_bitrate]
    elif fmt == "flac":
        codec = ["-codec:a", "flac"]
    else:
        codec = ["-c:a", "pcm_s16le"]
    _ffmpeg("-i", str(src), *codec, str(dst))
    return dst


def encode_mp3(src: Path, dst: Path, bitrate: str | None = None) -> Path:
    return encode(src, dst, "mp3", bitrate)


def compute_peaks(path: Path, buckets: int = 1600, coarse: int = 400) -> dict:
    """Max-abs envelopes at two resolutions (zoomed-in / zoomed-out), read in blocks."""
    info = sf.info(str(path))
    peaks: list[float] = []
    coarse_peaks: list[float] = []
    block = max(1, info.frames // buckets)
    cblock = max(block, info.frames // coarse)
    with sf.SoundFile(str(path)) as f:
        seen = 0
        cmax = 0.0
        while True:
            data = f.read(block, dtype="float32", always_2d=True)
            if not len(data):
                break
            peaks.append(round(float(np.abs(data).max()), 4))
            cmax = max(cmax, float(np.abs(data).max()))
            seen += 1
            if seen * block >= len(coarse_peaks) * cblock + cblock or (seen * block) // cblock > len(coarse_peaks):
                coarse_peaks.append(round(cmax, 4))
                cmax = 0.0
        if cmax:
            coarse_peaks.append(round(cmax, 4))
    return {
        "duration": info.frames / info.samplerate,
        "sample_rate": info.samplerate,
        "peaks": peaks[:buckets],
        "peaks_coarse": coarse_peaks[:coarse],
    }


def loudness(path: Path) -> dict:
    """Integrated loudness (EBU R128) and true peak, measured by ffmpeg's ebur128 filter."""
    try:
        proc = subprocess.run(
            [ffmpeg_bin(), "-hide_banner", "-nostats", *INPUT_OPTIONS, "-i", str(path), "-af", "ebur128=peak=true", "-f", "null", "-"],
            capture_output=True, text=True, timeout=600,
        )
        tail = proc.stderr[proc.stderr.rfind("Summary:"):] if "Summary:" in proc.stderr else ""
        lufs = re.search(r"I:\s*(-?\d+(?:\.\d+)?) LUFS", tail)
        peak = re.search(r"Peak:\s*(-?\d+(?:\.\d+)?) dBFS", tail)
        return {"lufs": float(lufs.group(1)) if lufs else None, "peak_db": float(peak.group(1)) if peak else None}
    except Exception:  # measurement is optional; never fail a job over it
        return {"lufs": None, "peak_db": None}


def _check_cancel(job_id: str, proc: subprocess.Popen | None = None) -> None:
    if store.cancel_requested(job_id):
        if proc and proc.poll() is None:
            proc.kill()
        raise Cancelled()


# ---------------------------------------------------------------- download

def normalize_url(url: str) -> str:
    """Accept a single public YouTube video ID; never fetch arbitrary URLs."""
    from urllib.parse import urlsplit, parse_qs
    try:
        if len(url) > 2000 or any(ord(c) < 32 for c in url):
            raise ValueError()
        u = urlsplit(url.strip())
        host = u.hostname
        if u.scheme not in ("http", "https") or u.username or u.password or u.port is not None:
            raise ValueError()
        video = ""
        if host == "youtu.be":
            video = u.path.removeprefix("/")
        elif host in {"youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"}:
            if u.path == "/watch":
                ids = parse_qs(u.query).get("v", [])
                video = ids[0] if len(ids) == 1 else ""
            elif re.fullmatch(r"/(?:shorts|live|embed)/[A-Za-z0-9_-]{11}/?", u.path):
                video = u.path.rstrip("/").split("/")[-1]
        if not re.fullmatch(r"[A-Za-z0-9_-]{11}", video):
            raise ValueError()
        return "https://www.youtube.com/watch?v=" + video
    except ValueError as exc:
        raise PipelineError("Paste a single YouTube video link (watch, Shorts or youtu.be). Playlists and other hosts are not supported.", "INVALID_URL") from exc


def classify_download_error(text: str) -> tuple[str, str]:
    """Map yt-dlp/extractor diagnostics to a stable code and a short, user-safe sentence."""
    t = text.lower()
    if any(k in t for k in ("sign in to confirm", "not a bot", "captcha", "confirm you're not a bot")):
        return "SOURCE_RESTRICTED", "This source asks for a human check, so the worker can't fetch it. Upload an audio file you are permitted to use instead."
    if any(k in t for k in ("private video", "login required", "authentication", "cookies")):
        return "SOURCE_AUTH_REQUIRED", "This source needs an account. Upload the file, or use a publicly downloadable link."
    if any(k in t for k in ("unsupported url", "no suitable extractor", "is not a valid url")):
        return "UNSUPPORTED_SOURCE", "That site isn't supported for import. Upload an audio file instead."
    if any(k in t for k in ("video unavailable", "removed", "not found", "404")):
        return "SOURCE_UNAVAILABLE", "The source couldn't be found or has been removed."
    if "timeout" in t or "timed out" in t:
        return "DOWNLOAD_TIMEOUT", "The download timed out. Try again or upload the file."
    if "max-filesize" in t:
        return "FILE_TOO_LARGE", "That file is larger than this worker allows."
    return "SOURCE_UNAVAILABLE", "The download failed. Try again, or upload the file instead."


def download_url(job_id: str, url: str, dest: Path) -> tuple[Path, str | None]:
    if not settings.enable_ytdlp:
        raise PipelineError("YouTube import is disabled on this worker.", "URL_DISABLED")
    url = normalize_url(url)
    import yt_dlp

    cap = settings.max_upload_mb * 1024 * 1024
    started = time.monotonic()
    dest.mkdir(parents=True, exist_ok=True)
    # Fresh attempt: never reuse an incomplete file left by a failed download.
    with tempfile.TemporaryDirectory(prefix="youtube-", dir=dest) as tmp:
        scratch = Path(tmp)
        def hook(d: dict) -> None:
            _check_cancel(job_id)
            if time.monotonic() - started > 240:
                raise PipelineError("The download timed out. Upload the audio file instead.", "DOWNLOAD_TIMEOUT")
            done = d.get("downloaded_bytes") or 0
            total = d.get("total_bytes") or d.get("total_bytes_estimate") or 0
            if done > cap or total > cap:
                raise PipelineError("Audio exceeds the import size limit.", "FILE_TOO_LARGE")
            if d.get("status") == "downloading":
                store.update(job_id, progress=round(0.005 + 0.035 * min(1, done / max(total, 1)), 4), stage="downloading")

        def match(info, *, incomplete=False):
            if info.get("is_live") or info.get("live_status") in {"is_live", "is_upcoming", "post_live"}:
                return "Live and upcoming streams are not supported."
            duration = info.get("duration")
            if duration is not None and duration > settings.max_duration:
                return "Source exceeds the maximum duration."
            if not incomplete and duration is None:
                return "Source duration is unknown."
            return None

        opts = {
            "quiet": True, "no_warnings": True, "noplaylist": True,
            "allowed_extractors": ["youtube"], "format": "bestaudio[protocol=https]/bestaudio[protocol=http]",
            "outtmpl": str(scratch / "audio.%(ext)s"), "max_filesize": cap,
            "match_filter": match, "progress_hooks": [hook], "socket_timeout": 15,
            "retries": 2, "extractor_retries": 1, "fragment_retries": 1,
            "cachedir": False, "enable_file_urls": False,
            "js_runtimes": {"node": {"path": settings.ytdlp_js_runtime or "/usr/local/bin/node"}},
        }
        try:
            with yt_dlp.YoutubeDL(opts) as ydl:
                info = ydl.extract_info(url, download=True)
                if not info or info.get("duration") is None or info["duration"] > settings.max_duration or info.get("is_live"):
                    raise PipelineError("Only videos within the worker duration limit can be imported.", "INVALID_URL")
                path = Path(ydl.prepare_filename(info))
        except (Cancelled, PipelineError):
            raise
        except yt_dlp.utils.DownloadError as exc:
            code, msg = classify_download_error(str(exc))
            raise PipelineError(msg, code) from exc
        if not path.is_file():
            raise PipelineError("No downloadable audio was returned. Check the video or upload a file.", "SOURCE_UNAVAILABLE")
        if path.stat().st_size > cap:
            raise PipelineError("Audio exceeds the import size limit.", "FILE_TOO_LARGE")
        duration = probe_duration(path)
        if not duration or duration > settings.max_duration + 1:
            raise PipelineError("Downloaded audio is invalid or too long.", "INVALID_URL")
        final = dest / ("download" + path.suffix)
        path.replace(final)
        return final, info.get("title")


# --------------------------------------------------------------- separation

def complement_name(stem: str) -> str:
    """Name of the "everything else" stem in two-stem mode."""
    return "instrumental" if stem == "vocals" else "backing"


def separate(job_id: str, wav: Path, model: str, device: str, options: dict | None = None) -> list[str]:
    opts = options or {}
    shifts = int(opts.get("shifts") or 1)
    overlap = float(opts.get("overlap") or 0.25)
    two = opts.get("two_stems") or None
    folder = store.job_dir(job_id)
    out = folder / "demucs"
    stems_dir = folder / "stems"
    shutil.rmtree(out, ignore_errors=True)
    shutil.rmtree(stems_dir, ignore_errors=True)
    cmd = [sys.executable, "-m", "demucs.separate", "-n", model, "-d", device, "-o", str(out), "--filename", "{stem}.{ext}", "--overlap", f"{overlap:.2f}"]
    if shifts > 1:
        cmd += ["--shifts", str(shifts)]
    if two:
        cmd += ["--two-stems", two]
    cmd.append(str(wav))
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, env={**os.environ, "PYTHONUNBUFFERED": "1"})
    assert proc.stdout is not None
    # Demucs prints one progress bar per (model in the bag) x (shift pass).
    n_bars, idx, last_pct = MODELS[model]["bag"] * shifts, 0, -1
    started, last_write = time.time(), 0.0
    separating = False  # bars printed before "Separating track" are weight downloads
    tail: deque[str] = deque(maxlen=40)
    buf = b""
    fd = proc.stdout.fileno()
    while True:
        chunk = os.read(fd, 4096)
        if not chunk:
            break
        buf += chunk
        *lines, buf = re.split(rb"[\r\n]", buf)
        for raw in lines:
            line = raw.decode("utf-8", "ignore").strip()
            if not line:
                continue
            tail.append(line)
            if m := re.search(r"bag of (\d+) models", line):
                n_bars = max(1, int(m.group(1))) * shifts
            if "Separating track" in line:
                separating, started = True, time.time()
                continue
            if not separating:
                if (m := re.search(r"(\d{1,3})%\|", line)) and time.time() - last_write > 1.5:
                    store.update(job_id, stage="separating", detail=f"downloading {model} weights (first run) {m.group(1)}%")
                    last_write = time.time()
                continue
            if m := re.search(r"(\d{1,3})%\|", line):
                pct = int(m.group(1))
                if pct + 10 < last_pct:  # a new progress bar = next pass
                    idx = min(idx + 1, n_bars - 1)
                last_pct = pct
                frac = min(1.0, (idx + pct / 100) / n_bars)
                now = time.time()
                if now - last_write > 0.75:
                    _check_cancel(job_id, proc)
                    elapsed = now - started
                    eta = elapsed / frac * (1 - frac) if frac > 0.04 else None
                    store.update(job_id, stage="separating", progress=round(0.06 + 0.8 * frac, 4), eta_seconds=round(eta) if eta else None, detail=f"pass {idx + 1} of {n_bars}")
                    last_write = now
    code = proc.wait()
    _check_cancel(job_id)
    if code != 0:
        text = "\n".join(tail)
        if device == "cuda" and "out of memory" in text.lower():
            raise CudaOutOfMemory()
        last = next((l for l in reversed(tail) if "Error" in l or "error" in l), tail[-1] if tail else f"exit code {code}")
        raise PipelineError("Separation failed. Try the fast model or a shorter range.", "PROCESSING_FAILED")
        log.warning("demucs failed: %s", last[-300:])
    produced = out / model
    stems_dir.mkdir(exist_ok=True)
    wanted = [two, f"no_{two}"] if two else MODELS[model]["stems"]
    names = []
    for stem in wanted:
        src = produced / f"{stem}.wav"
        if src.exists():
            name = complement_name(two) if two and stem.startswith("no_") else stem
            shutil.move(str(src), stems_dir / f"{name}.wav")
            names.append(name)
    shutil.rmtree(out, ignore_errors=True)
    if not names:
        raise PipelineError("Demucs finished but wrote no stems.", "PROCESSING_FAILED")
    return names


# ----------------------------------------------------------------- analysis

_MAJOR = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
_MINOR = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])
_NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"]


def analyze(wav: Path) -> tuple[dict, list[float]]:
    """Tempo + beat grid via librosa beat tracking; key via Krumhansl-Schmuckler profiles over mean chroma."""
    import librosa

    y, sr = librosa.load(str(wav), sr=22050, mono=True)
    tempo, beat_frames = librosa.beat.beat_track(y=y, sr=sr)
    bpm = float(np.atleast_1d(tempo)[0])
    beats = [round(float(t), 3) for t in librosa.frames_to_time(beat_frames, sr=sr)]
    chroma = librosa.feature.chroma_cqt(y=y[: 240 * sr], sr=sr).mean(axis=1)
    scores = []
    for i in range(12):
        scores.append((float(np.corrcoef(np.roll(_MAJOR, i), chroma)[0, 1]), f"{_NAMES[i]} major"))
        scores.append((float(np.corrcoef(np.roll(_MINOR, i), chroma)[0, 1]), f"{_NAMES[i]} minor"))
    scores.sort(reverse=True)
    return {"bpm": round(bpm, 1) if bpm > 0 else None, "key": scores[0][1], "key_confidence": round(scores[0][0], 3), "beats": len(beats)}, beats


# ---------------------------------------------------------------- the job

def run_job(job_id: str) -> None:
    job = store.read(job_id)
    if job is None:
        return
    folder = store.job_dir(job_id)
    if store.cancel_requested(job_id):
        store.remove(job_id)
        return
    started = time.time()
    model = job["model"]
    opts = job.get("options") or {}
    device = detect_device()
    store.update(job_id, status="running", stage="preparing", progress=0.01, started_at=started, device=device, error=None, eta_seconds=None)
    try:
        source = job["source"]
        if source["type"] == "url":
            store.update(job_id, stage="downloading", progress=0.005)
            src, title = download_url(job_id, source["url"], folder / "input")
            if title and job.get("name") == source["url"]:
                store.update(job_id, name=title[:120])
        else:
            src = folder / "input" / source["stored_as"]
        original = probe_duration(src)
        store.update(job_id, stage="normalizing", progress=0.04)
        wav = folder / "mix.wav"
        duration = normalize(src, wav, opts.get("start"), opts.get("end"))
        ranged = opts.get("start") is not None or opts.get("end") is not None
        truncated = bool(not ranged and original and original > settings.max_duration + 0.5)
        store.update(job_id, stage="separating", progress=0.06, duration=round(duration, 2), truncated=truncated)
        try:
            stems = separate(job_id, wav, model, device, opts)
        except CudaOutOfMemory:
            log.warning("job %s: CUDA OOM, retrying on CPU", job_id)
            device = "cpu"
            store.update(job_id, device="cpu", detail="GPU ran out of memory; retrying on CPU")
            stems = separate(job_id, wav, model, "cpu", opts)
        separated_at = time.time()
        store.update(job_id, stage="analyzing", progress=0.88, eta_seconds=None, detail="tempo, key, loudness")
        analysis, beats = analyze(wav)
        (folder / "beats.json").write_text(json.dumps({"bpm": analysis["bpm"], "beats": beats}))
        levels = loudness(wav)
        store.update(job_id, stage="finishing", progress=0.93, detail="waveforms and MP3s")
        (folder / "peaks").mkdir(exist_ok=True)
        for name in ["mix", *stems]:
            path = wav if name == "mix" else folder / "stems" / f"{name}.wav"
            (folder / "peaks" / f"{name}.json").write_text(json.dumps(compute_peaks(path)))
            _check_cancel(job_id)
        for name in stems:
            encode(folder / "stems" / f"{name}.wav", folder / "stems" / f"{name}.mp3", "mp3")
        finished = time.time()
        store.update(
            job_id,
            status="done",
            stage="done",
            progress=1.0,
            detail=None,
            finished_at=finished,
            result={
                "duration": round(duration, 2),
                "sample_rate": 44100,
                "stems": stems,
                "separation_seconds": round(separated_at - started, 1),
                "total_seconds": round(finished - started, 1),
                **analysis,
                **levels,
            },
        )
        log.info("job %s done in %.1fs (%s, %s, %s)", job_id, finished - started, model, device, opts)
    except Cancelled:
        store.update(job_id, status="cancelled", stage="cancelled", detail=None)
        store.remove(job_id)
    except PipelineError as exc:
        store.update(job_id, status="error", stage="error", error=str(exc), error_code=exc.code, detail=None)
    except Exception:  # unexpected: log it, show a short safe message
        log.exception("job %s failed", job_id)
        store.update(job_id, status="error", stage="error", error="Processing failed. Try again, or pick the fast model.", error_code="PROCESSING_FAILED", detail=None)


# ------------------------------------------------------------ transcription

_PROGRAMS = {"bass": 33, "vocals": 53, "piano": 0, "guitar": 25}
_RANGES: dict[str, tuple[float | None, float | None]] = {"bass": (30.0, 400.0), "vocals": (80.0, 1100.0), "guitar": (75.0, 1400.0)}
MIDI_DEFAULTS = {"onset": 0.5, "frame": 0.3, "min_note_ms": 58.0, "min_hz": None, "max_hz": None, "pitch_bends": False}


def transcribe(job_id: str, stem: str, options: dict | None = None) -> dict:
    folder = store.job_dir(job_id)
    wav = folder / "mix.wav" if stem == "mix" else folder / "stems" / f"{stem}.wav"
    if not wav.exists():
        raise PipelineError(f"No '{stem}' audio for this job.")
    import contextlib
    import os
    import sys

    from basic_pitch import ICASSP_2022_MODEL_PATH
    from basic_pitch.inference import predict

    # basic_pitch prints progress to stdout. When transcription runs on a pooled thread whose
    # parent log pipe has closed, that print raises BrokenPipeError and kills the transcription.
    # Sending it to the null device removes the failure mode entirely.
    devnull = open(os.devnull, "w")

    o = {**MIDI_DEFAULTS, **{k: v for k, v in (options or {}).items() if v is not None}}
    job = store.read(job_id) or {}
    bpm = float((job.get("result") or {}).get("bpm") or 120.0)
    fmin, fmax = _RANGES.get(stem, (None, None))
    fmin = o["min_hz"] or fmin
    fmax = o["max_hz"] or fmax
    started = time.time()
    with contextlib.redirect_stdout(devnull):
        _, midi, _ = predict(
            str(wav),
            ICASSP_2022_MODEL_PATH,
            onset_threshold=float(o["onset"]),
            frame_threshold=float(o["frame"]),
            minimum_note_length=float(o["min_note_ms"]),
            minimum_frequency=fmin,
            maximum_frequency=fmax,
            multiple_pitch_bends=bool(o["pitch_bends"]),
            melodia_trick=True,
            midi_tempo=bpm,
        )
    devnull.close()
    for inst in midi.instruments:
        inst.name = stem
        inst.program = _PROGRAMS.get(stem, 0)
    out = folder / "midi"
    out.mkdir(exist_ok=True)
    midi.write(str(out / f"{stem}.mid"))
    meta = {
        "stem": stem,
        "notes": sum(len(i.notes) for i in midi.instruments),
        "seconds": round(time.time() - started, 2),
        "created_at": time.time(),
        "model": "basic-pitch (ICASSP 2022)",
        "options": {"onset": o["onset"], "frame": o["frame"], "min_note_ms": o["min_note_ms"], "pitch_bends": bool(o["pitch_bends"])},
    }
    (out / f"{stem}.json").write_text(json.dumps(meta))
    return meta


# ------------------------------------------------------------- mix render

def _atempo_chain(factor: float) -> list[float]:
    """atempo accepts 0.5-2.0 per instance on older ffmpeg; chain two for wider ranges."""
    if abs(factor - 1.0) < 1e-4:
        return []
    if 0.5 <= factor <= 2.0:
        return [factor]
    root = math.sqrt(factor)
    return [root, root]


def render_mix(job_id: str, stems: dict[str, float], semitones: float = 0.0, tempo: float = 1.0, fmt: str = "wav") -> Path:
    """Sum the chosen stems at the given gains (dB), then optionally shift pitch and change tempo.
    Pitch: resample by 2^(st/12) then time-correct with atempo (WSOLA). Tempo: atempo."""
    folder = store.job_dir(job_id)
    inputs: list[str] = []
    parts: list[str] = []
    labels: list[str] = []
    for i, (name, gain_db) in enumerate(stems.items()):
        path = folder / "stems" / f"{name}.wav"
        if not path.exists():
            raise PipelineError(f"No '{name}' stem for this job.")
        inputs += ["-i", str(path)]
        parts.append(f"[{i}:a]volume={gain_db:.2f}dB,aformat=sample_fmts=fltp:channel_layouts=stereo[s{i}]")
        labels.append(f"[s{i}]")
    if not labels:
        raise PipelineError("Nothing to render: every stem is muted.")
    n = len(labels)
    if n > 1:
        # amerge + pan is an exact, unnormalised sum on every ffmpeg version (amix averages and ramps its gain).
        left = "+".join(f"c{2 * i}" for i in range(n))
        right = "+".join(f"c{2 * i + 1}" for i in range(n))
        chain = [f"amerge=inputs={n}", f"pan=stereo|c0={left}|c1={right}"]
    else:
        chain = ["anull"]
    ratio = 2 ** (semitones / 12)
    processed = abs(semitones) > 1e-3 or abs(tempo - 1.0) > 1e-3
    if abs(semitones) > 1e-3:
        chain += [f"asetrate={44100 * ratio:.4f}", "aresample=44100"]
    chain += [f"atempo={f:.6f}" for f in _atempo_chain(tempo / ratio)]
    if processed or any(g > 0 for g in stems.values()):
        chain.append("alimiter=limit=0.97:level=false")  # only when levels can exceed the source
    graph = ";".join(parts) + ";" + "".join(labels) + ",".join(chain) + "[out]"
    fd, tmp = tempfile.mkstemp(suffix=f".{fmt}", dir=folder)
    os.close(fd)
    codec = {"mp3": ["-codec:a", "libmp3lame", "-b:a", settings.mp3_bitrate], "flac": ["-codec:a", "flac"]}.get(fmt, ["-c:a", "pcm_s16le"])
    try:
        _ffmpeg(*inputs, "-filter_complex", graph, "-map", "[out]", "-ar", "44100", *codec, tmp)
    except Exception:
        Path(tmp).unlink(missing_ok=True)
        raise
    return Path(tmp)


# ------------------------------------------------------------- metadata

def ffprobe(path: Path) -> dict:
    """ffprobe JSON when a real ffprobe exists; otherwise parse `ffmpeg -i` stderr into the same shape."""
    bin_ = ffprobe_bin()
    if bin_:
        proc = subprocess.run(
            [bin_, "-v", "error", "-show_format", "-show_streams", "-of", "json", *INPUT_OPTIONS, str(path)],
            capture_output=True, text=True, timeout=60,
        )
        try:
            return json.loads(proc.stdout or "{}")
        except json.JSONDecodeError:
            pass
    proc = subprocess.run([ffmpeg_bin(), "-hide_banner", "-nostdin", *INPUT_OPTIONS, "-i", str(path)], capture_output=True, text=True, input="", timeout=60)
    err = proc.stderr
    info: dict = {"format": {}, "streams": []}
    m = re.search(r"Duration: (\d+):(\d+):(\d+(?:\.\d+)?)", err)
    if m:
        info["format"]["duration"] = str(int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3)))
    m = re.search(r"bitrate: (\d+) kb/s", err)
    if m:
        info["format"]["bitrate"] = str(int(m.group(1)) * 1000)
    tags = dict(re.findall(r"^\s+(\w+):\s+(.+)$", err, flags=re.M))
    if tags:
        info["format"]["tags"] = tags
    for sm in re.finditer(r"Stream #\d+:\d+.*?: (Audio|Video): (\w+)(?:,\s*([\d]+) Hz)?", err):
        info["streams"].append({"codec_type": sm.group(1).lower(), "codec_name": sm.group(2), "sample_rate": sm.group(3) or "0"})
    return info


def job_metadata(job_id: str) -> dict:
    """Tags, duration, bitrate, codec — from the original upload plus cover-art detection."""
    folder = store.job_dir(job_id)
    inputs = folder / "input"
    candidates = sorted(inputs.glob("original*")) if inputs.exists() else []
    if not candidates and inputs.exists():
        candidates = sorted(inputs.glob("download*"))
    src = candidates[0] if candidates else (folder / "mix.wav")
    info = ffprobe(src)
    fmt = info.get("format", {})
    tags = {k.lower(): v for k, v in (fmt.get("tags") or {}).items()}
    stream = next((s for s in info.get("streams", []) if s.get("codec_type") == "audio"), {})
    cover = any(s.get("codec_type") == "video" and (s.get("disposition", {}).get("attached_pic") == 1 or s.get("codec_name") in {"mjpeg", "png", "bmp", "webp"}) for s in info.get("streams", []))
    return {
        "title": tags.get("title") or (store.read(job_id) or {}).get("name"),
        "artist": tags.get("artist") or tags.get("album_artist"),
        "album": tags.get("album"),
        "date": tags.get("date") or tags.get("year"),
        "genre": tags.get("genre"),
        "lyrics": tags.get("lyrics") or tags.get("unsyncedlyrics"),
        "duration": float(fmt.get("duration") or 0),
        "bitrate": int(fmt.get("bitrate") or 0),
        "codec": stream.get("codec_name"),
        "sample_rate": int(stream.get("sample_rate") or 0),
        "has_cover": cover,
    }


def extract_art(job_id: str) -> Path | None:
    """Pull the embedded cover out of the original upload as JPEG."""
    folder = store.job_dir(job_id)
    inputs = folder / "input"
    candidates = sorted(inputs.glob("original*")) if inputs.exists() else []
    if not candidates and inputs.exists():
        candidates = sorted(inputs.glob("download*"))
    src = candidates[0] if candidates else None
    if not src:
        return None
    out = folder / "art.jpg"
    if out.exists():
        return out
    proc = subprocess.run(
        [ffmpeg_bin(), "-hide_banner", "-loglevel", "error", "-nostdin", "-y", *INPUT_OPTIONS, "-i", str(src), "-map", "0:v:0", "-frames:v", "1", "-c:v", "mjpeg", str(out)],
        capture_output=True, text=True, input="", timeout=60,
    )
    return out if proc.returncode == 0 and out.exists() and out.stat().st_size > 1000 else None


# --------------------------------------------------------------- lyrics

LRCUA = {"User-Agent": "Lyrista/2.1 (+https://lyrista.app)", "Lrclib-Client": "lyrista/2.1"}


def fetch_lyrics(artist: str | None, title: str | None, duration: float | None = None, q: str | None = None) -> dict | None:
    """LRCLIB (open, keyless). Exact-ish match first, then search; best by duration proximity."""
    import urllib.parse
    import urllib.request

    def get(url: str) -> object:
        req = urllib.request.Request(url, headers=LRCUA)
        with urllib.request.urlopen(req, timeout=10) as res:
            return json.loads(res.read())

    try:
        if artist and title:
            params = urllib.parse.urlencode({"artist_name": artist, "track_name": title})
            if duration:
                params += f"&duration={int(duration)}"
            try:
                exact = get(f"https://lrclib.net/api/get?{params}")
                if isinstance(exact, dict) and exact.get("plainLyrics"):
                    return _lrc_record(exact)
            except Exception:
                pass
        term = q or " ".join(x for x in (artist, title) if x)
        if not term:
            return None
        results = get(f"https://lrclib.net/api/search?q={urllib.parse.quote(term)}")
        if not isinstance(results, list) or not results:
            return None
        if duration:
            results.sort(key=lambda r: abs((r.get("duration") or 0) - duration) if not r.get("instrumental") else 1e9)
        return _lrc_record(results[0])
    except Exception as exc:
        raise PipelineError(f"LRCLIB lookup failed: {exc}") from exc


def _lrc_record(r: dict) -> dict:
    return {
        "id": r.get("id"),
        "title": r.get("trackName"),
        "artist": r.get("artistName"),
        "album": r.get("albumName"),
        "duration": r.get("duration"),
        "instrumental": bool(r.get("instrumental")),
        "plain": r.get("plainLyrics"),
        "synced": r.get("syncedLyrics"),
        "source": "lrclib.net",
    }


# ------------------------------------------------------- speech-to-text

_STT_MODELS: dict = {}


def stt(job_id: str, stem: str | None, model_size: str = "tiny", language: str | None = None) -> dict:
    """faster-whisper (MIT) with word timestamps — the 'pronunciation' view: every word pinned in time."""
    from faster_whisper import WhisperModel

    folder = store.job_dir(job_id)
    wav = folder / "stems" / f"{stem}.wav" if stem and stem != "mix" else folder / "mix.wav"
    if not wav.exists():
        raise PipelineError(f"No '{stem or 'mix'}' audio for this job.")
    t0 = time.time()
    if model_size not in _STT_MODELS:
        _STT_MODELS.clear()
        _STT_MODELS[model_size] = WhisperModel(str(Path("/models/whisper") / model_size) if (Path("/models/whisper") / model_size).exists() else model_size, device="cpu", compute_type="int8", local_files_only=True)
    segments, info = _STT_MODELS[model_size].transcribe(str(wav), word_timestamps=True, beam_size=5, vad_filter=True, language=language or None)
    segs = [
        {
            "start": round(s.start, 3),
            "end": round(s.end, 3),
            "text": s.text.strip(),
            "words": [{"word": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3), "p": round(w.probability, 3)} for w in (s.words or [])],
        }
        for s in segments
    ]
    words = [w for s in segs for w in s["words"]]
    out = folder / "stt"
    out.mkdir(exist_ok=True)
    stem_key = stem or "mix"
    payload = {"model": f"faster-whisper/{model_size}/int8", "language": info.language, "seconds": round(time.time() - t0, 2), "segments": segs, "words": words}
    (out / f"{stem_key}.json").write_text(json.dumps(payload))
    # Line-level LRC from segments — import straight into any karaoke player.
    def ts(t: float) -> str:
        m = int(t // 60)
        sec = t - m * 60
        return f"[{m:02d}:{sec:05.2f}]"
    lrc = "\n".join(f"{ts(s['start'])}{s['text']}" for s in segs if s["text"])
    (out / f"{stem_key}.lrc").write_text(lrc + "\n", encoding="utf-8")
    return {"stem": stem_key, "language": info.language, "segments": len(segs), "words": len(words), "seconds": payload["seconds"], "files": {"json": f"/jobs/{job_id}/stt/{stem_key}.json", "lrc": f"/jobs/{job_id}/stt/{stem_key}.lrc"}}


QUEUE_ENQUEUER: Callable[[str], None] = lambda _id: None  # wired by app.main


def duplicate_job(job_id: str) -> str | None:
    """Copy the original upload into a new job with the same name, model and options, then queue it."""
    from .config import settings as _s

    src = store.read(job_id)
    if src is None:
        return None
    new_id = store.new_id()
    folder = store.job_dir(new_id)
    (folder / "input").mkdir(parents=True, exist_ok=True)
    for f in (store.job_dir(job_id) / "input").glob("*"):
        shutil.copy2(f, folder / "input" / f.name)
    now = time.time()
    job = {
        "id": new_id,
        "name": src.get("name") or "Copy",
        "model": src.get("model") or _s.default_model,
        "options": src.get("options") or {},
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
        "source": src.get("source", {}),
    }
    store.write(job)
    QUEUE_ENQUEUER(new_id)
    return new_id



# Models

## Separation — Demucs v4 (Meta AI, MIT)
| ID | Stems | Bag | Weights | 30 s on 4 vCPU (measured) |
| --- | --- | --- | --- | --- |
| `htdemucs_ft` | vocals, drums, bass, other | 4 | 320.8 MB | 103.7 s |
| `htdemucs` | vocals, drums, bass, other | 1 | 80.2 MB | 22.4 s · 34.7 s end-to-end |
| `htdemucs_6s` | + guitar, piano | 1 | 52.4 MB | 20.3 s |

Options: `two_stems` (isolate → `instrumental`/`backing`), `shifts` 1–5 (2 passes = 40.9 s),
`overlap` 0.10–0.50, `start`/`end`. CUDA is used when present; OOM retries on CPU.

## Transcription — Basic Pitch (Spotify, Apache-2.0)
TFLite runtime on Python 3.10/Linux. Onset 0.05–0.95 (default 0.5), frame 0.05–0.95 (0.3),
min note 10–1000 ms (58), pitch bends, per-stem bands (bass 30–400 Hz, vocals 80–1100, guitar
75–1400). Measured: 129–145 notes from 30 s in 0.62–1.06 s.
**Drums are not pitched** — transcribing them produces noise; the docs say so in-product.

## Speech — faster-whisper (SYSTRAN, MIT) on Whisper weights (MIT)
`tiny` / `base` / `small`, int8 on CPU, `word_timestamps=True`, VAD on.
Measured: 30 s vocals → 7.5 s; 3:33 stem → 13.3 s, 354 words, 72 segments.
Word-level timestamps only — no phoneme-level claim. Sung vocals are harder than speech;
no WhisperX alignment is integrated.

## Analysis — librosa (ISC)
BPM + beat grid (`beat_track`), key via Krumhansl–Schmuckler on mean chroma with confidence.
Measured: 99.4 BPM, 49 beats, G major (0.80). Half/double-time errors occur on sparse arrangements.

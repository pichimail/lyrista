# Performance

Hardware: 4 vCPU, no GPU, 30 s public-domain fixture. All numbers measured in this repository.

| Operation | Measured |
| --- | --- |
| Supervisor spawn → `/health` 200 | ~2 s (venv warm) |
| Venv bootstrap (cold) | ~10 s with `uv` + CPU wheels cached; minutes on first download |
| `htdemucs` separation | 22.4 s (model only) · 34.7 s end-to-end |
| `htdemucs_6s` | 20.3 s |
| `htdemucs` 2 passes | 40.9 s |
| `htdemucs_ft` | 103.7 s |
| Basic Pitch, bass stem | 0.62 s cold · 0.91–1.06 s via fast pool |
| faster-whisper `tiny`, 30 s | 7.5 s |
| faster-whisper `tiny`, 3:33 | 13.3 s (354 words) |
| ffmpeg mix render, 6 stems → WAV | 0.24 s |
| Peaks (2 resolutions) | 1600 + 400 buckets per stem |
| Page routes | 49, all < 100 ms warm |

## Notes
- Separation is serial (`MAX_CONCURRENT=1`) to avoid CPU contention between Demucs runs.
- MIDI / STT / render run on a 4-worker fast pool so they never queue behind separation.
- Peaks are precomputed at two resolutions; zooming never re-decodes audio.
- Visualiser loops stop when the panel is off-screen, the tab is hidden, or reduced-motion is set.
- Waveforms are drawn from precomputed peaks — no decode on the client.

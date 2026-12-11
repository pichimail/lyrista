# One-shot build prompt

```text
Build "Lyrista", a self-hosted AI music studio.

Stack: Next.js App Router + TypeScript + Tailwind; PostgreSQL via Drizzle; FastAPI worker with
Demucs (htdemucs/htdemucs_ft/htdemucs_6s), Basic Pitch, faster-whisper, librosa, ffmpeg; RQ + Valkey
queue with in-process fallback; Tone.js + Web Audio + wavesurfer.js; Zustand; Radix.

Routes: / (hero-04 landing with a live real-stem demo), /features, /models, /use-cases, /pricing,
/about, /contact, /blog(+/[slug]), /docs(+/[...slug]) with Pagefind search, /changelog(+rss), /login,
/signup, /terms /privacy /cookies /security, /status, /workspace, /studio.

Worker API: POST /jobs (file|url, model, two_stems, shifts, overlap, start, end, batch), SSE
/jobs/{id}/events with stage/progress/ETA/position, stems with range support (wav/mp3/flac), peaks at
two resolutions, beats, metadata, art, POST /midi, POST /jobs/{id}/stt (word timestamps → json+lrc),
POST /jobs/{id}/render, download.zip, retry, duplicate, delete, /convert.

Security: proxy route allowlist; job ownership for signed-in and guest sessions; structured error
codes; no tracebacks or extractor dumps in the UI.

Workspace: three panels, upload/URL, shimmer stage text, high-contrast instrument waveforms, loop A/B,
A/B original vs stems, speed, per-stem gain/mute/solo, mix render (pitch ±12 st, tempo 50–150%),
MIDI with tunable thresholds, lyrics, STT, metadata/art, fullscreen waveform, context menus.
Studio: multitrack timeline, drag/trim/split/duplicate/cross-track drag, per-track EQ/comp/reverb/
delay, plugin rack, master limiter + analyser, markers, metronome, tap tempo, snap, undo/redo,
session save/open, offline WAV/MP3/MIDI export, visualiser panel.

Design tokens: bg #080808, workspace #0D0D0D, panels #121212, menus #181818, selected #202020,
separators #262626, text #F5F5F5/#999999, accent #F5C76A; instruments vocals #FFCA63, drums #FF6259,
bass #A895FF, guitar #65D989, piano #61B9FF, other #45DCC5, midi #F28BC0. Hairline borders, ghost
controls, 12–13px text, tabular numerals, no gradients or emoji, tooltips instead of paragraphs.
Worker must self-start on deployment boot (venv bootstrap + uvicorn spawn) — never report a permanent
"worker offline".
```

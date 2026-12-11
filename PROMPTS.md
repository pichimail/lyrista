# Lyrista — one-shot build prompts

Copy a block into your AI builder of choice. Each is self-contained.

## 1. Full stack (this repo)

```text
Build "Lyrista": a self-hosted AI music studio. Next.js (App Router) + TypeScript + Tailwind web app;
python FastAPI worker with Demucs (stems), Basic Pitch (MIDI) and faster-whisper (word-timed STT);
librosa analysis; ffmpeg for normalize/render; yt-dlp + deno for URL import; Redis/RQ queue with an
in-process fallback; PostgreSQL via Drizzle. Docker Compose: web, worker, rq-worker, valkey, postgres.
Routes: / (hero-04 landing), /features, /models, /use-cases, /pricing, /about, /contact, /blog(+/[slug]),
/docs(+/[...slug]), /changelog(+rss.xml), /login, /signup, legal pages, /status, /workspace, /studio.
Workspace: upload/URL, queue position, SSE progress, waveforms, solo/mute/gain, loop, A/B, mix render,
MIDI with tunable thresholds, lyrics (LRCLIB), STT, metadata + cover art. Studio: Tone.js multitrack
timeline, mixer, EQ/comp/reverb/delay, plugin rack, markers, metronome, offline WAV/MP3/MIDI export.
Anti-slop: hairline borders, flat colour, no gradients/emoji; minimal copy; AA focus states;
verify at 375/768/1024/1440. Docs in content/*.mdx with Pagefind search and Shiki.
```

## 2. Worker only

```text
Build a FastAPI audio worker: POST /jobs (file|url, model, two_stems, shifts, overlap, start, end),
SSE at GET /jobs/{id}/events with stage/progress/eta/position parsed from demucs output, stems with
HTTP range support, peaks, beats, POST /midi (basic-pitch), POST /jobs/{id}/render (amerge+pan sum,
asetrate pitch, atempo, limiter), POST /lyrics (LRCLIB proxy), POST /jobs/{id}/stt (faster-whisper
word_timestamps → json + .lrc), GET metadata/art via ffprobe/ffmpeg. RQ queue with in-process
fallback. Pin everything. MIT/Apache code only.
```

## 3. Studio DAW only

```text
Build a browser DAW route (/studio) with Tone.js: multitrack timeline (drag/trim/split, snap,
drag between tracks), per-track EQ3 + compressor + reverb/delay sends + plugin rack
(distortion/chorus/phaser/bitcrusher/autofilter/tremolo wet gains), master gain/limiter/analyser,
markers, metronome, tap tempo, loop, undo/redo, session save/open JSON, offline render to WAV 16/24
and MP3 (via worker /convert), MIDI export via @tonejs/midi, 1px react-resizable-panels splitters,
DPR-aware canvas waveforms from precomputed peaks. Keyboard shortcuts. Touch-friendly at 375px.
```

## 4. Marketing site only

```text
Build the Lyrista marketing site: hero-04 design DNA (crimson textured field, ring-of-cards record,
serif display + Inter Tight + JetBrains Mono, 8px controls, 1px hairlines, quint ease-out).
Sections: stack strip, how-it-works, live resizable demo (real stems + MIDI piano roll),
product tour tabs with real screenshots, model picker with measured timings, benchmarks bars,
controls grid, API code tabs (Shiki), data-flow diagram, research papers, pricing, FAQ (FAQPage
JSON-LD), blog, docs, changelog+rss, legal, status. Every CTA is a real route. Pagefind search (⌘K).
```

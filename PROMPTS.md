# Lyrista — build & integration prompts

Copy-paste prompts used to build and extend Lyrista (Next.js 16 App Router + TypeScript + Tailwind v4, Python FastAPI worker + Demucs + Basic Pitch + faster-whisper).

| File | Use it for |
| --- | --- |
| [`prompts/one-shot-build.md`](prompts/one-shot-build.md) | Rebuild the whole product from one prompt — marketing site, Workspace, Studio, worker, docs |
| [`prompts/backend-integration.md`](prompts/backend-integration.md) | Add Lyrista STEM/MIDI/lyrics services to an existing backend, AI agent or DAW |
| [`INTEGRATIONS.md`](INTEGRATIONS.md) | Concrete HTTP/JS/Python integration guide with the deployed URL |

## Current stack summary

- Web: Next.js 16 (App Router, Turbopack), React 19, TypeScript 5.9, Tailwind 4, Radix UI, react-resizable-panels, wavesurfer.js, Tone.js + @tonejs/midi, zustand, react-hook-form + zod, MDX + Shiki + Pagefind.
- Data: PostgreSQL 16 + Drizzle ORM.
- Worker: Python 3.10, FastAPI, RQ + Redis/Valkey (in-process fallback), Demucs 4.0.1 (htdemucs / htdemucs_ft / htdemucs_6s), Basic Pitch 0.4 (TFLite), faster-whisper 1.1, librosa, pretty_midi, mutagen, ffmpeg (imageio-ffmpeg static binary), yt-dlp.
- Run: `docker compose up --build` (web + worker + rq-worker + redis + db).

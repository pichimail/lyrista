# Feature inventory — Lyrista (consolidation baseline)

Written **before** this consolidation pass, as required. It inventories what both prior builds
contained and states, for each capability, whether it is **implemented**, **partial**, or **absent**
in the codebase this pass started from. Nothing here is aspirational.

## Stack (preserved, not replaced)

Next.js App Router · React · TypeScript · Tailwind · PostgreSQL + Drizzle ORM · FastAPI worker ·
RQ + Valkey queue · FFmpeg/FFprobe · Demucs (`htdemucs`, `htdemucs_ft`, `htdemucs_6s`) ·
Basic Pitch · faster-whisper · Tone.js · Web Audio · wavesurfer.js · Zustand · Radix UI ·
react-resizable-panels · Docker (CPU + GPU) · Docker Compose.

## Routes

| Route | State before this pass |
| --- | --- |
| `/` hero-04 landing: stack strip, how-it-works, live stem demo (real Demucs output), product tour, model picker, benchmarks, controls grid, API tabs, data flow, research, pricing, FAQ (JSON-LD), blog, CTA | implemented |
| `/features`, `/models`, `/use-cases`, `/pricing` (billing toggle, calculator from measured RTFs, comparison), `/about`, `/contact` (RHF+zod+server action+honeypot), `/blog` + `/blog/[slug]` (MDX, reading time, tags), `/changelog` (+ `/rss.xml`) | implemented |
| `/docs` + `/docs/[...slug]`: sidebar tree, sticky ToC, Shiki + copy, Pagefind search (⌘K), MDX in `content/docs` | implemented |
| `/login`, `/signup` (scrypt + DB sessions, `?next=`) | implemented |
| `/terms`, `/privacy`, `/cookies`, `/security` | implemented |
| `/status`: DB + worker probes, 30 s auto-refresh | implemented |
| `/workspace`: app-shell SPA, upload/URL, queue position, SSE progress, stems, loop, A/B, speed, MIDI (tunable), lyrics (LRCLIB + BYOK), STT, metadata/art, context menus | implemented |
| `/studio`: multitrack timeline, drag/trim/split/duplicate, cross-track drag, per-track EQ/comp/reverb/delay, plugin rack (6), master limiter + meter, markers, metronome, tap tempo, snap, undo/redo, session save/open, offline WAV/MP3/MIDI export | implemented |
| `/not-found`, `sitemap.xml`, `robots.txt`, `rss.xml`, `icon.svg`, `apple-icon.svg`, redirects | implemented |

## API (worker, FastAPI)

`GET /health` · `POST /jobs` (file \| url, model, two_stems, shifts, overlap, start, end, batch) ·
`GET /jobs/{id}` (JSON or SSE) · `GET /jobs/{id}/events` · `GET /jobs/{id}/stems/{stem}`
(wav/mp3/flac, range requests) · `GET /jobs/{id}/mix` · `GET /jobs/{id}/peaks/{name}`
(two resolutions) · `GET /jobs/{id}/beats` · `GET /jobs/{id}/metadata` · `GET /jobs/{id}/art` ·
`POST /lyrics` · `POST /jobs/{id}/stt` · `GET /jobs/{id}/stt/{name}` · `GET /jobs/{id}/download.zip` ·
`POST /jobs/{id}/render` (gains, pitch ±12 st, tempo 0.5–2×, wav/mp3/flac) · `POST /midi` ·
`GET /jobs/{id}/midi/{stem}.mid` · `POST /jobs/{id}/retry` · `DELETE /jobs/{id}` · `POST /convert` ·
OpenAPI at `/docs` — **all implemented**.

Structured error codes: `URL_DISABLED`, `INVALID_URL`, `SOURCE_RESTRICTED`, `SOURCE_AUTH_REQUIRED`,
`UNSUPPORTED_SOURCE`, `SOURCE_UNAVAILABLE`, `DOWNLOAD_TIMEOUT`, `FILE_TOO_LARGE`,
`PROCESSING_FAILED` — **implemented** (mapped from yt-dlp/extractor diagnostics; no tracebacks
or extractor dumps reach the client).

## API (web)

`/api/worker/[...path]` streaming proxy (SSE, range, uploads) — **implemented, but
unrestricted** (no allowlist, no job ownership) → security gap carried into this pass.
`/api/status`, `/api/me`, `/api/me/jobs`, `/api/me/keys`, `/api/keys/verify`, `/api/health` — implemented.

## Database (Drizzle)

`users`, `sessions`, `user_jobs`, `api_keys` (sha256 at rest, prefix, last-used), `subscribers`,
`contact_messages`, `doc_feedback` — implemented. Missing: per-job ownership for guest/API
consumers, encrypted provider secrets.

## Processing

Demucs separation (4/6-stem, isolate+complement, 1–5 passes, overlap, time range, batch, CUDA→CPU
fallback on OOM) — implemented. Basic Pitch MIDI per stem with tunable onset/frame/min-note/pitch-bends
and per-stem pitch ranges — implemented. librosa BPM + beat grid + Krumhansl–Schmuckler key — implemented.
EBU R128 loudness + true peak — implemented. faster-whisper word-timestamp STT (tiny/base/small, int8)
with `.json` + `.lrc` — implemented. ffmpeg mix render (amerge+pan exact sum, asetrate pitch, atempo,
limiter only when levels can rise) — implemented, null-tested at −37.6 dBFS residual.

## Measured on 4 vCPU / no GPU, 30 s fixture

| Step | Result |
| --- | --- |
| `htdemucs_6s` | 20.3 s |
| `htdemucs` | 22.4 s → 34.7 s (later run, same hardware, includes analysis/peaks/MP3) |
| `htdemucs`, 2 passes, vocals+instrumental | 40.9 s |
| `htdemucs_ft` | 103.7 s |
| Basic Pitch, bass stem | 0.62 s (141 notes) · 0.91–1.06 s warm |
| Mix render, 6 stems → WAV | 0.24 s |
| faster-whisper `tiny`, 30 s vocals | 7.5 s |
| faster-whisper `tiny`, 3:33 vocal stem | 13.3 s (354 words) |

## Known defects at the start of this pass

1. **P0 — "Worker offline" on every fresh deployment.** Nothing started the Python worker: the
   platform boots with `next start` only, `package.json` had no worker script, and the sandbox had
   wiped the Python venv (`~/.venvs/lyrista` gone, 0 uvicorn processes). The user-visible message
   was therefore permanent.
2. **P0 — No API authorization.** `/api/worker/[...path]` forwarded everything: job reads,
   downloads, deletions and event streams were reachable by guessing a 12-hex job id.
3. **P1 — Export centre narrow.** Only Studio-side offline WAV 16/24 + MP3 + MIDI. No FLAC/OGG/Opus/
   M4A/AIFF/32-bit float, no sample-rate or loudness-normalisation options, no server-side export queue.
4. **P1 — Visualiser set incomplete.** Had spectrum, oscilloscope, peak/RMS, band energy, beat,
   goniometer (rotated mono, not true L/R). Missing waterfall and true stereo waveform.
5. **P1 — BYOK client-only.** Provider keys lived in localStorage; no server-side encrypted store
   for signed-in users.
6. **P2 — Documentation set** was README/ROUTES/LICENSES/INTEGRATION/PROMPTS only; the full
   markdown list in the brief was absent.
7. **P2 — No automated test suite** (no Python tests, no Playwright specs, no DSP numerics).

## Regression-preservation checklist

Before this pass, verified working and must remain working:

- [ ] Guest file upload → separation → stems with playback, mute, solo, gain
- [ ] Authorized direct media URL import (no extractor) and YouTube import via yt-dlp + deno
- [ ] `URL_DISABLED` / `SOURCE_RESTRICTED` surfaced with upload alternative, no raw dumps
- [ ] 4-, 6- and 2-stem separation, isolate complement naming (`instrumental` / `backing`)
- [ ] SSE progress with polling fallback; queue position; measured ETA; no fake percentages
- [ ] Cancel, retry (stage-resumable), duplicate, rename, delete
- [ ] MIDI extraction with tunable thresholds and per-stem pitch ranges; `.mid` download
- [ ] Lyrics lookup + synced `.lrc`; STT `.json`/`.lrc`; metadata; embedded art
- [ ] Loop A/B, A/B original vs stems, speed with pitch preserved, 200% monitor boost
- [ ] Studio: timeline editing, mixer, plugin rack, markers, metronome, tap tempo, session I/O
- [ ] Offline render matches live playback; WAV 16/24 + MP3 + MIDI export
- [ ] Marketing demo plays real stems/MIDI from `public/demo` without triggering production jobs
- [ ] `/api/status` reports database and worker truthfully
- [ ] Landing demo assets all resolve (`/demo/*.mp3`, `/demo/*.json`, `/demo/*.mid`, `/tour/*.jpg`)

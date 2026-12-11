# Build comparison — what was consolidated

Build (3) was the frontend foundation. Build (2)'s processing, API surface and documentation
strength were restored where it was stronger. Nothing was overwritten wholesale.

| Area | Kept from (3) | Restored from (2) | Result |
| --- | --- | --- | --- |
| Frontend shell | app-shell SPA, three-panel workspace, bottom tabs on mobile, resizable splitters | — | kept |
| Design | OLED tokens, instrument palette, Swiss compact type | hero-04 identity | unified |
| Separation | fast model default, tunable options | batch upload, isolate + complement, CUDA OOM fallback | both |
| Job engine | SSE + polling fallback, shimmer stages | duplicate, resume-from-stage, stuck recovery, fast pool | both |
| MIDI | tunable thresholds, per-stem ranges, piano roll | one-model-per-process cache | both |
| Lyrics/STT | LRCLIB + BYOK endpoint, word timings | full-mix transcription, `.lrc` export | both |
| Metadata | ffprobe with ffmpeg fallback | embedded art, cover JPEG | both |
| API | versioned worker surface | route allowlist, job ownership, guest identity | both |
| Worker lifecycle | in-process queue, RQ path | supervisor with venv bootstrap + spawn | both |
| Docs | README/ROUTES/LICENSES | full markdown set, `FEATURE_INVENTORY.md` | both |
| Demo assets | real Demucs output in `public/demo` | attribution + licence | both |

## Regressions fixed during consolidation
1. Worker never started on deployment boot → supervisor (`src/lib/worker-supervisor.ts`).
2. Unrestricted `/api/worker/*` proxy → allowlist + session/guest job ownership.
3. Guest jobs had no persisted ownership → `guest_jobs` table.
4. Export formats limited to WAV/MP3/MIDI → see `PRODUCTION_AUDIT.md`.

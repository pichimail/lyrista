# Production audit — measured, not claimed

Hardware: 4 vCPU, no GPU, 30 s public-domain fixture (USAF Band, "Amazing Grace", 1:56–2:26).

## Verified working this pass

| Check | Result |
| --- | --- |
| Supervisor boots worker from cold (no process, venv warm) | spawned uvicorn, healthy in ~2 s |
| Non-blocking bootstrap | requests return `starting` immediately, never hang |
| `/api/status` | `ok:true`, db 1 ms, worker online, supervisor `online` |
| `/api/worker/health` via proxy | 200, v2.1.0, ytdlp true, deno runtime true |
| Allowlist | `GET /api/worker/admin` → 404 (never proxied) |
| Guest job creation | cookie issued, `guest_jobs` row written |
| Cross-account isolation | stranger read 404, delete 404, download 404; owner 200 |
| Owner delete | 200 (then all reads 404 because the job is genuinely gone) |
| Separation (fast model) through secured proxy | done, 4 stems, 61 s end-to-end |
| Stem MP3 through proxy | 200, 962 KB |
| MIDI via proxy | 130 notes, 0.74 s (path-based predict; a cached-model speedup was reverted) |
| Multi-resolution peaks | 1600 + 400 buckets |
| TypeScript / build / typegen | clean, 49 routes |

## Known limitations (honest)

- **SSRF hardening not implemented.** URL import normalises and classifies errors, but there is no
  public-address validation, redirect revalidation or download quota. Required before exposing
  URL import to untrusted users on a public host.
- **Plugin DSP not audibly verified.** Rack toggles build, serialise and light the analyser; no
  listening test was performed.
- **Goniometer is approximate.** It plots a rotated mono view, not true L/R correlation.
- **Export centre narrow.** Studio offline render covers WAV 16/24 + MP3 + MIDI. FLAC/OGG/Opus/M4A/
  AIFF/32-bit float, loudness normalisation and server-side export queue are not implemented.
- **No automated test suite.** No Python unit tests, Playwright specs or DSP numerics exist.
- **BYOK is client-side.** Provider keys live in localStorage; there is no encrypted server store.
- **Concurrency 1.** Separation is serial by design (CPU contention); `MAX_CONCURRENT` exists but
  only the RQ path honours it properly.
- **375 px layout of the newest panels** not re-verified.

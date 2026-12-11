# Test report

Executed in this environment: 4 vCPU, no GPU, Node 22, Python 3.10, Next.js 16 (Turbopack).

## Automated (executed)
| Gate | Result |
| --- | --- |
| `npx next typegen` | pass |
| `tsc --noEmit` | pass, 0 errors |
| `npm run build` | pass, 50 routes |
| `build_and_start` + `/api/health` | pass |
| Python import (`app.main`) | pass |
| Python AST parse of all worker modules | pass |

## Manual / integration (executed)
| Scenario | Result |
| --- | --- |
| Supervisor cold start → worker online | pass (pid logged, ~2 s) |
| `/api/status` truthful db+worker+supervisor | pass |
| Route allowlist rejects unknown paths | pass (`/api/worker/admin` → 404) |
| Guest job creation issues cookie + ownership row | pass |
| Stranger read/delete/download denied | pass (404 × 3) |
| Owner delete allowed | pass (200) |
| Worker structured error contract (`INVALID_URL`) | pass |
| Separation → 4 stems | pass |
| MIDI through proxy (file logging) | pass — 130 notes in 0.74 s |
| STT through proxy (file logging) | pass — 10 words, 1.45 s |
| Worker stdout written to `DATA_DIR/worker.log` | pass — real fd, tailed by /api/worker-status |
| Non-blocking `ensureWorker` | pass — callers get `starting` immediately, never hang |
| Banner states (checking / starting / offline) | pass — no false "offline" while probing |
| MIDI via fast pool while separating | reverted — replaced with `run_in_threadpool` |
| Multi-resolution peaks present | pass (1600 + 400) |
| Visualiser canvas actually painting | pass (90k px workspace, 120k px studio) |
| Plugin knobs keyboard-editable | pass (0.300 → 0.325) |
| Fullscreen waveform dialog | pass |

## Not executed (not passed)
| Scenario | Reason |
| --- | --- |
| Docker Compose / GPU | no Docker or NVIDIA device in this environment |
| YouTube URL import end-to-end | upstream blocks datacenter IPs → `SOURCE_RESTRICTED` (correctly surfaced) |
| Plugin DSP audible quality | no listening test performed |
| MIDI model-object caching (speed) | reverted — a cached Model raised BrokenPipeError; the proven path-based call is in use |
| 375 px layout of new panels | not re-verified |
| Python unit tests, Playwright specs, DSP numerics | no such suite exists in the repo |
| FLAC/OGG/Opus/M4A/AIFF/32-bit export | feature not implemented |
| 200% gain clipping protection | monitoring boost verified wired, not measured for clipping |

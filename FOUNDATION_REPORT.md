# Consolidation and P0 verification — 2026-12-11

## Input lineage

All four ZIPs examined. Archive (2) is the canonical source tree, superseding the unsuffixed base. Archive (3), the successor to (1), provides the editable MIDI piano roll now wired into Studio; it does not replace the more advanced canonical DSP, proxy, metadata panel or job schema. Competing alternative implementations were deliberately not copied into the build. Existing OLED track palette and responsive layout are retained; input and select pointer focus styles are softened while keyboard focus remains visible. No new paid API or GPU dependency was introduced.

## Changes

- Local Compose: CPU forced, fast default model, model preloading, no Deno or yt-dlp runtime dependency, one CPU separation worker, private service ports, loopback web binding, persistent Valkey queue volume, no first-request Python bootstrap.
- URL and remote lyrics import denied at API level, no URL deduplication across users, FFmpeg restricts input protocols and demuxers (including denial of concat and HLS playlists). This is a fail-closed local policy, not a public internet URL-import solution.
- Proxy authorizes MIDI body job IDs, registers newly duplicated job ownership, refuses unowned history claims, rejects cross-site mutations, fails closed on ownership storage failure. Corrects worker duplicate queue target, retry queue IDs and atomic file naming. Removes public worker logs and settings for external provider credentials.
- Real generated demo media, matching peaks, MIDI files and honest metadata. Fixed Studio demo source resolution and Workspace demo MIDI links. Ported editable MIDI piano roll. Preserved native audio/MIDI editing, effects and exports.
- Removed archived runtime logs/jobs. Fixed Docker missing-lock bootstrap; added local startup, tests, smoke script and git exclusions.

## Tests actually executed here

- 11 Python unittest cases passed (see `docs/test-results.txt`): actual health, CPU config, denied URL/lyrics, invalid ID, empty upload, real FFmpeg normalization, probing, MP3 conversion, playlist rejection, real mix render, readable demo files/MIDI. Upload/duplicate admission uses a mocked queue, not mocked audio inference.
- Python source compilation passed. TypeScript syntax transpilation passed; this is not a dependency-resolved typecheck.
- Compose YAML parsed with PyYAML. Actual Docker Compose execution was not available.
- No network access to npm registry; no Docker daemon; Basic Pitch package and Demucs weights unavailable for actual model tests. No browser visual QA, listening tests or cross-session database integration ran here.

## P0 status and release gates

| Gate | Status |
|---|---|
| Consolidate four source archives | Implemented |
| Remove bundled runtime data | Implemented |
| Restore playable sample assets | Generated and validated |
| CPU local processing profile | Implemented; worker health tested |
| Disable remote import and reject playlist inputs | Tested |
| Job isolation fixes | Implemented; web/DB integration pending |
| Dependency lock/bootstrap | Bootstrap implemented; actual resolution pending |
| Full production build | Pending |
| Real Demucs and Basic Pitch inference | Pending |
| Browser Studio playback, mobile layout, export/DSP listening | Pending |

This is a hardened **local foundation candidate**, not a certified production release. Before public deployment, add authenticated admission quotas, body-size enforcement before multipart parsing, hardened worker isolation, persistent per-user projects, proper migration strategy and full security/load/browser QA. Historical reports from the source archives do not certify this build.

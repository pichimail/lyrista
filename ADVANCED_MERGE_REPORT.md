# Archive (4) integration audit and verification

## Inputs
- `lyrista--stems-and-midi-daw (4).zip`: 207 ZIP entries, valid integrity; frontend authority.
- `Lyrista-Vercel-Preview.zip`: hardened CPU backend and demo audio.
- GitHub `pichimail/lyrista` main at `503526b42f313ec8b50d4b79dc91ca51bcdd2cce`.

## Decisions
The new archive's landing page, CSS, design system, navigation, settings/preferences, live dashboard, Workspace and Studio are the baseline. No new marketing layout, typography, colour palette, replacement cover art or external image service is introduced. The original archive lacks ring JPEGs and two dashboard JPEGs. Missing ring artwork is hidden and missing dashboard screenshots fall back to the original archive's playable React dashboards. Demo media from the hardened foundation replaces the archive's incomplete media set; original synthesized demo attribution is explicit.

The hardened backend retains CPU Demucs, Basic Pitch, Whisper, FFmpeg/librosa, local queue, PostgreSQL, job ownership, allowlisted proxy and disabled remote imports. Updated archive (4) client contracts map MIDI thresholds, STT timestamps, metadata/art, original-mix URLs and selected-stem ZIP requests to that backend. Account-backed key authentication is implemented in the proxy; optional external-provider credentials are not persisted or used for inference. Real server key and ownership end-to-end tests remain pending.

Browser additions: monophonic local MIDI pitch detection in a Web Worker, bundled demo jobs, Studio MIDI export, playable sample assets, preserved native DSP and WAV rendering. The browser pitch detector is not Basic Pitch and cannot isolate instruments or transcribe polyphonic full mixes. Actual AI separation still needs the CPU model worker. The archive does not ship a browser Demucs model.

## Verification
- ZIP (4) integrity: pass.
- 106 TypeScript/TSX source files parsed with TypeScript compiler: zero syntax diagnostics.
- 11 Python foundation tests: pass (real FFmpeg mix/normalization/MP3, unsafe upload rejection, queue admission, duplicate, disabled network paths, demo assets).
- Browser MIDI DSP unit test: 440 Hz A4, 261.63 Hz C4, silence: pass.
- Local source import-path scan: no missing relative or alias module paths after removing obsolete demo module.
- Full npm dependency installation, TypeScript semantic checks, Next.js build, browser/physical-mobile UI, end-to-end pretrained model inference, DB/API ownership: not executed in this environment. Registry/GitHub network DNS is unavailable from the local file sandbox.

## Publish state
The merged package is not uploaded to GitHub and is not deployed. The existing deployment remains unchanged. The deployment script clones fresh main, refuses a changed baseline, resolves a lockfile, runs typecheck/build and unit test, then pushes without force. It never modifies an existing checkout. Vercel will build from the Git push. Verify deployment status and browser interactions before calling the new version production-ready.

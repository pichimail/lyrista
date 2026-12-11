# Lyrista — CPU foundation

Local-first music workstation. Next.js + React browser DAW, local Python audio worker, PostgreSQL job ownership and Valkey/RQ background processing. **No hosted GPU, paid API or external account is required.** Docker downloads packages, container layers and free pretrained model weights on first build; this ZIP is not an offline installer. User audio stays on the local machine in the supplied configuration.


## Live preview and source

- [Lyrista](https://lyrista-lime.vercel.app)
- [Workspace](https://lyrista-lime.vercel.app/workspace)
- [Studio](https://lyrista-lime.vercel.app/studio)
- [Documentation](https://lyrista-lime.vercel.app/docs)
- [GitHub repository (private)](https://github.com/pichimail/lyrista)

Vercel hosts the browser-only preview: bundled demo audio and MIDI, browser DAW editing and native effects. Actual Demucs separation, Basic Pitch transcription and worker-backed export require the local CPU stack. No paid inference API is configured.

## Quick start (recommended)

Install Docker Desktop (macOS/Windows) or Docker Engine + Compose v2 (Linux). Allocate approximately 8 GB RAM or more and allow several GB of free disk for ML packages and weights. CPU processing can take minutes; use `htdemucs` first.

```bash
bash scripts/start-local.sh
```

Or run `docker compose up --build -d` directly. Open:

- http://localhost:3000/ — playable original synthetic demo
- http://localhost:3000/workspace — upload audio; separate stems; transcribe to MIDI
- http://localhost:3000/studio — browser multitrack DAW; import WAV/MP3/MIDI; edit and export WAV/MIDI; MP3 requires local worker
- http://localhost:3000/status — local service health

Only the web port is published, bound to loopback. Redis, Postgres and worker are private to Compose. Do not expose this profile publicly. `docker compose down` stops services; named volumes persist. `docker compose down -v` **deletes** job audio and account data.

## Real inference versus demo

The bundled demo is an original synthesized mix with four known stems (the vocal slot contains a synth lead, not human singing) and authored MIDI. It is not a Demucs benchmark. The actual upload pipeline uses CPU Demucs (`htdemucs`, `htdemucs_ft`, `htdemucs_6s`) and Basic Pitch. The Docker build preloads all three Demucs models plus Whisper tiny. Other Whisper variants need a local cache. No cloud inference fallback exists. Remote URL import and remote lyrics lookup are deliberately disabled in this edition; upload lawful local audio instead.

## Verify after startup

```bash
python3 scripts/smoke-local.py  # real five-second Demucs and MIDI test, no mock model
```

For development, with frontend dependencies installed: `npm run typecheck && npm run build`. With worker dependencies + `worker/requirements-dev.txt` installed: `python -m unittest discover -s worker/tests -v`. See `FOUNDATION_REPORT.md` for actual validation and open release gates.

## Dependencies and scope

The input archives omitted every npm lockfile. The startup script creates a lockfile before the first build when npm is available; Docker can resolve one internally otherwise. Keep the resulting lockfile in version control. A lockfile was not fabricated offline. Dependency resolution, full Next.js compilation, Docker/Redis/Postgres integration and actual pretrained inference remain unverified in the inspection environment.

Studio project metadata is browser-local and imported audio may require relinking after reload. Remote project persistence and multi-user internet hosting are later work. Previous documentation and measurements are retained for provenance in `docs/historical/`; they are not current test evidence and can refer to features disabled in this edition. `FOUNDATION_REPORT.md` overrides those statements.

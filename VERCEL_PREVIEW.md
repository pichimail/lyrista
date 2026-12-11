# Vercel deployment — browser preview

- https://lyrista-lime.vercel.app
- https://lyrista-lime.vercel.app/workspace
- https://lyrista-lime.vercel.app/studio
- https://lyrista-lime.vercel.app/docs
- https://github.com/pichimail/lyrista

Vercel browser preview mode defaults on. It does not deploy a persistent Python worker, queue, PostgreSQL, Demucs, Basic Pitch or Whisper. Bundled demo, browser DAW, WAV/MIDI export and local monophonic MIDI use no paid APIs. Full AI processing runs via `bash scripts/start-local.sh` on your own CPU. The preview does not transmit audio to an external model. Do not set `LYRISTA_BROWSER_PREVIEW=0` unless a secure CPU worker and database have been configured.

The new archive (4) frontend candidate is not yet deployed. Validate the full build before publishing; the included script enforces that gate.

# Vercel browser-only preview

This variant preserves the CPU foundation and adds an explicit browser preview mode. It does not deploy Demucs, Basic Pitch, Whisper, PostgreSQL or Redis to Vercel. The demo assets and browser DAW remain available; actual AI processing requires the original local Docker stack. Preview mode defaults on for Vercel. Set LYRISTA_BROWSER_PREVIEW=0 only after configuring a secured backend and DATABASE_URL.

No full Next.js build or browser run was available in the packaging environment; verify deployment logs and the Studio before treating as ready.

## Live preview and source

- [Lyrista](https://lyrista-lime.vercel.app)
- [Workspace](https://lyrista-lime.vercel.app/workspace)
- [Studio](https://lyrista-lime.vercel.app/studio)
- [Documentation](https://lyrista-lime.vercel.app/docs)
- [GitHub repository (private)](https://github.com/pichimail/lyrista)

Vercel hosts the browser-only preview: bundled demo audio and MIDI, browser DAW editing and native effects. Actual Demucs separation, Basic Pitch transcription and worker-backed export require the local CPU stack. No paid inference API is configured.

The product tour uses bundled interface illustrations, not captured screenshots. Links open the real app.

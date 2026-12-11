# UI remediation

UI commit: 947d5a095dce598022fc615290fd90c647074e38.

Root causes: missing ring and tour JPEGs; undefined foreground variable; fixed header overlapping the preview notice. Replaced with CSS ring art, five bundled SVG interface illustrations, direct theme tokens and a sticky header in normal flow. No external image service is used. The illustrations are not screenshots or inference results. Source-level fixes committed; desktop and mobile interaction checks remain required.

## Live preview and source

- [Lyrista](https://lyrista-lime.vercel.app)
- [Workspace](https://lyrista-lime.vercel.app/workspace)
- [Studio](https://lyrista-lime.vercel.app/studio)
- [Documentation](https://lyrista-lime.vercel.app/docs)
- [GitHub repository (private)](https://github.com/pichimail/lyrista)

Vercel hosts the browser-only preview: bundled demo audio and MIDI, browser DAW editing and native effects. Actual Demucs separation, Basic Pitch transcription and worker-backed export require the local CPU stack. No paid inference API is configured.

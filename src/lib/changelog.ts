export type Release = { version: string; date: string; title: string; summary: string; items: { kind: "New" | "Improved" | "Fixed"; text: string }[] };

export const CHANGELOG: Release[] = [
  {
    version: "2.2.0",
    date: "2026-12-09",
    title: "URL import, lyrics, STT, BYOK",
    summary: "yt-dlp with a deno JS runtime, LRCLIB lyrics, word-timed speech, cover art, settings and API keys.",
    items: [
      { kind: "New", text: "URL import works out of the box: direct media links stream straight down; YouTube etc. go through yt-dlp with deno (YTDLP_JS_RUNTIME)." },
      { kind: "New", text: "Lyrics tab: LRCLIB lookup by file tags, synced .lrc download, BYOK custom endpoint + key." },
      { kind: "New", text: "Speech-to-text: faster-whisper (tiny/base/small, int8) with word timestamps; exports .json and .lrc. Measured 7.5 s for 30 s of vocals." },
      { kind: "New", text: "Metadata + embedded cover art on every job (ffprobe / ffmpeg)." },
      { kind: "New", text: "Settings: accent themes, reduce motion, 200% volume boost, BYOK keys, API key generator (sha256 at rest, /api/keys/verify)." },
      { kind: "New", text: "Studio: plugin rack (drive, chorus, phaser, crush, wah, tremolo), spectrum visualiser on the master bus." },
      { kind: "New", text: "OLED waveform palette, shimmering status text, view-transition page fades, animated logo loader, SVG favicons." },
      { kind: "New", text: "Integrations doc with copy-paste prompts for music apps, AI creators and DAW builders; PROMPTS.md and INTEGRATION.md." },
      { kind: "Fixed", text: "Mix renderer sums stems exactly (amerge+pan); ffprobe fallback parser when no ffprobe binary exists." },
    ],
  },
  {
    version: "2.1.0",
    date: "2026-12-09",
    title: "Every dial",
    summary: "Advanced options across the worker, Workspace and Studio.",
    items: [
      { kind: "New", text: "Separation options: isolate one stem, 1–5 passes, overlap, time range, batch upload." },
      { kind: "New", text: "Tunable Basic Pitch: onset, frame, minimum note, pitch bends, re-run in place." },
      { kind: "New", text: "Mix render endpoint: stem gains, pitch ±12 st, tempo 50–200%, WAV/FLAC/MP3." },
      { kind: "New", text: "Beat grid and EBU R128 loudness on every job; FLAC downloads." },
      { kind: "New", text: "Workspace: A/B original, A–B loop, speed, beat ruler, shortcuts." },
      { kind: "New", text: "Studio: per-track EQ, compressor, reverb and delay sends; master limiter and meter." },
      { kind: "New", text: "Studio: clip gain, fades, reverse; drag between tracks; markers, metronome, tap tempo." },
      { kind: "New", text: "Studio: session files, 24-bit and normalized export, loop-range export, MIDI export." },
      { kind: "Fixed", text: "Mix summing is now exact (amerge + pan); validation errors use the standard envelope." },
    ],
  },
  {
    version: "2.0.0",
    date: "2026-12-08",
    title: "Stems, MIDI and a studio",
    summary: "Lyrista becomes a self-hosted AI music studio.",
    items: [
      { kind: "New", text: "Python worker: FastAPI + Demucs (htdemucs_ft, htdemucs_6s, htdemucs) with SSE progress." },
      { kind: "New", text: "Basic Pitch transcription per stem, written with pretty_midi." },
      { kind: "New", text: "Workspace: upload or URL, queue position, waveforms, solo/mute/gain, downloads." },
      { kind: "New", text: "Studio: multitrack timeline, mixer, loop, snap, offline mixdown to WAV and MP3." },
      { kind: "New", text: "Redis/RQ queue with in-process fallback; docker-compose for web, worker, queue, database." },
      { kind: "Improved", text: "librosa tempo and key detection on every job." },
    ],
  },
  {
    version: "1.4.0",
    date: "2026-12-01",
    title: "Resizable web player",
    summary: "The last release of the discovery app this codebase grew from.",
    items: [
      { kind: "New", text: "Three-panel player with keyboard-resizable splitters." },
      { kind: "Fixed", text: "Signed preview URLs refreshed on every play." },
    ],
  },
];

export type Release = { version: string; date: string; title: string; summary: string; items: { kind: "New" | "Improved" | "Fixed"; text: string }[] };

export const CHANGELOG: Release[] = [
  {
    version: "2.1.0",
    date: "2026-12-09",
    title: "Deeper controls",
    summary: "Advanced options in both apps, and a longer landing page.",
    items: [
      { kind: "New", text: "Workspace: Demucs shifts, overlap and two-stems; Basic Pitch thresholds; batch queue; original-mix lane; selected-stem zip." },
      { kind: "New", text: "Studio: FX rack (low-pass, high-pass, reverb, delay), channel and master meters, metronome, clip gain/fades/rate/transpose." },
      { kind: "New", text: "Studio: editable piano roll, project export/import (.json), track duplicate/reorder, zoom to fit, MP3 bitrate." },
      { kind: "New", text: "Worker: `stems=` filter on zip downloads; `shifts`, `overlap`, `two_stems` and threshold fields on the API." },
      { kind: "Improved", text: "Job list search, clear-finished, and a model matrix with measured timings on the landing page." },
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

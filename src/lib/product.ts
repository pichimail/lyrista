/* Product facts shared by marketing pages. Every number here was measured in this repository. */

export const BENCH_MACHINE = "4 vCPU · no GPU · 30 s clip";

export type ModelFact = { id: string; tag: string; stems: string[]; bag: number; weightsMb: number; seconds: number; use: string };

export const MODEL_FACTS: ModelFact[] = [
  { id: "htdemucs_ft", tag: "Best quality", stems: ["vocals", "drums", "bass", "other"], bag: 4, weightsMb: 320.8, seconds: 103.7, use: "Final stems" },
  { id: "htdemucs", tag: "Fast", stems: ["vocals", "drums", "bass", "other"], bag: 1, weightsMb: 80.2, seconds: 22.4, use: "Drafts · batches" },
  { id: "htdemucs_6s", tag: "6 stems", stems: ["vocals", "drums", "bass", "guitar", "piano", "other"], bag: 1, weightsMb: 52.4, seconds: 20.3, use: "Guitar · piano" },
];

export const BENCH: { label: string; detail: string; seconds: number }[] = [
  { label: "htdemucs_6s", detail: "6 stems", seconds: 20.3 },
  { label: "htdemucs", detail: "4 stems", seconds: 22.4 },
  { label: "htdemucs · 2 passes", detail: "vocals + instrumental", seconds: 40.9 },
  { label: "htdemucs_ft", detail: "4 stems · bag of 4", seconds: 103.7 },
];

export const BENCH_FACTS: { label: string; value: string; detail: string }[] = [
  { label: "Bass → MIDI", value: "0.62 s", detail: "Basic Pitch · 141 notes" },
  { label: "6-stem mix render", value: "0.24 s", detail: "ffmpeg · WAV" },
  { label: "Stems summed vs. source", value: "−37.6 dB", detail: "residual · source at −16.3 dBFS" },
];

export const CONTROLS: { group: string; href: string; items: [string, string][] }[] = [
  {
    group: "Separation",
    href: "/docs/models/demucs",
    items: [
      ["Model", "ft · fast · 6-stem"],
      ["Isolate", "one stem + the rest"],
      ["Passes", "1–5"],
      ["Overlap", "0.10–0.50"],
      ["Range", "start – end"],
    ],
  },
  {
    group: "Transcription",
    href: "/docs/models/basic-pitch",
    items: [
      ["Onset", "0.05–0.95"],
      ["Frame", "0.05–0.95"],
      ["Min note", "10–1000 ms"],
      ["Pitch bends", "on · off"],
      ["Band", "per stem, Hz"],
    ],
  },
  {
    group: "Mix export",
    href: "/docs/api/render",
    items: [
      ["Stems", "mute · solo · gain"],
      ["Pitch", "±12 semitones"],
      ["Tempo", "50–200%"],
      ["Format", "WAV · FLAC · MP3"],
    ],
  },
  {
    group: "Studio",
    href: "/docs/studio",
    items: [
      ["EQ", "3 bands · ±12 dB"],
      ["Dynamics", "compressor · limiter"],
      ["Sends", "reverb · delay"],
      ["Clips", "gain · fades · reverse"],
      ["Export", "16/24-bit · MP3 · MIDI"],
    ],
  },
];

export const SHORTCUTS: { app: string; keys: [string, string][] }[] = [
  {
    app: "Workspace",
    keys: [
      ["Space", "Play"],
      ["← →", "Seek"],
      ["[ ]", "Loop in / out"],
      ["L", "Loop"],
      ["O", "Original"],
      ["1–6", "Solo"],
    ],
  },
  {
    app: "Studio",
    keys: [
      ["Space", "Play"],
      ["S", "Split"],
      ["Q", "Quantize"],
      ["M", "Marker"],
      ["C", "Click"],
      ["Ctrl Z", "Undo"],
    ],
  },
];

export const PAPERS: { authors: string; title: string; venue: string; href: string; used: string }[] = [
  { authors: "Rouard, Massa, Défossez", title: "Hybrid Transformers for Music Source Separation", venue: "ICASSP 2023", href: "https://arxiv.org/abs/2211.08553", used: "htdemucs · htdemucs_ft · htdemucs_6s" },
  { authors: "Défossez", title: "Hybrid Spectrogram and Waveform Source Separation", venue: "ISMIR MDX Workshop 2021", href: "https://arxiv.org/abs/2111.03600", used: "Demucs architecture" },
  { authors: "Bittner, Bosch, Rubinstein, Meseguer-Brocal, Ewert", title: "A Lightweight Instrument-Agnostic Model for Polyphonic Note Transcription and Multipitch Estimation", venue: "ICASSP 2022", href: "https://arxiv.org/abs/2203.09893", used: "Basic Pitch" },
  { authors: "McFee et al.", title: "librosa: Audio and Music Signal Analysis in Python", venue: "SciPy 2015", href: "https://librosa.org/doc/latest/index.html", used: "Tempo · beat grid · chroma" },
];

export const TOUR: { id: string; label: string; src: string; alt: string; caption: string }[] = [
  { id: "stems", label: "Stems", src: "/tour/stems.jpg", alt: "Workspace showing six separated stems with waveforms, loop region and beat ruler", caption: "Solo, mute, loop, A/B against the source." },
  { id: "options", label: "Options", src: "/tour/options.jpg", alt: "Workspace new-job panel with isolate, passes, overlap and range options", caption: "Isolate a stem. Add passes. Process a slice." },
  { id: "midi", label: "MIDI", src: "/tour/midi.jpg", alt: "Workspace inspector with a piano roll and Basic Pitch settings", caption: "Tune thresholds, re-run in a second." },
  { id: "studio", label: "Studio", src: "/tour/studio.jpg", alt: "Studio timeline with stem tracks, a MIDI track, markers and the mixer", caption: "Arrange stems and MIDI on one timeline." },
  { id: "inspector", label: "FX", src: "/tour/inspector.jpg", alt: "Studio inspector with EQ, compressor, sends, clip fades and session effects", caption: "EQ, dynamics, sends, fades — rendered offline." },
];

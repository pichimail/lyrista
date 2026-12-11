/* Shared facts for the marketing pages. Times are measured in this repo (4 vCPU, no GPU, 30 s clip). */

export const MODELS = [
  { id: "htdemucs", bag: 1, stems: ["vocals", "drums", "bass", "other"], seconds: 28.9, measured: true },
  { id: "htdemucs_ft", bag: 4, stems: ["vocals", "drums", "bass", "other"], seconds: 103.7, measured: true },
  { id: "htdemucs_6s", bag: 1, stems: ["vocals", "drums", "bass", "guitar", "piano", "other"], seconds: null, measured: false },
] as const;

export const OUTPUTS: [string, string, string][] = [
  ["Stems", "WAV · 44.1 kHz · 16-bit", "MP3 · 256 kbps"],
  ["MIDI", ".mid · one file per stem", "General MIDI program"],
  ["Bundle", ".zip · stems + MIDI", "or selected stems"],
  ["Waveform", "JSON peaks · 1,600 buckets", "per stem"],
  ["Analysis", "BPM · key · confidence", "librosa"],
  ["Mixdown", "WAV · MP3 128–320 kbps", "from Studio"],
];

export const LOCAL_REMOTE: [string, string, string][] = [
  ["Audio goes to", "Your disk", "Someone else's"],
  ["Cost", "Your hardware", "Per minute or month"],
  ["Speed", "Your CPU or GPU", "Shared GPUs"],
  ["Works offline", "After the first model download", "No"],
  ["Queue", "Yours", "Theirs"],
  ["Limits", "You set them", "They set them"],
];

export const USE_CASES: [string, string][] = [
  ["Practice", "Mute the part you're learning."],
  ["Remix", "Same recording, new arrangement."],
  ["Sampling", "Clean loops from any source."],
  ["Teaching", "Solo one instrument at a time."],
  ["Karaoke", "Two stems: vocals + no_vocals."],
  ["Game audio", "Stems for adaptive mixes."],
];

export const LIMITS: [string, string][] = [
  ["Max length", "10 min · configurable"],
  ["Max upload", "200 MB · configurable"],
  ["Retention", "48 h · configurable"],
  ["Queue", "Redis/RQ or in-process"],
  ["Device", "CPU or CUDA"],
  ["Formats in", "Anything ffmpeg decodes"],
];

export const OPEN_MODELS: [string, string, string, string][] = [
  ["Demucs", "Separation", "MIT", "https://github.com/facebookresearch/demucs"],
  ["Basic Pitch", "Transcription", "Apache-2.0", "https://github.com/spotify/basic-pitch"],
  ["librosa", "Tempo · key", "ISC", "https://librosa.org"],
  ["Tone.js", "Studio", "MIT", "https://tonejs.github.io"],
  ["ffmpeg", "Decode · encode", "GPL", "https://ffmpeg.org"],
  ["yt-dlp", "URL import", "Unlicense", "https://github.com/yt-dlp/yt-dlp"],
];

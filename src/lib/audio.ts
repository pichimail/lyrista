/* Client-side audio helpers: WAV encoding, multi-resolution peaks, MIDI read/write, colours. */
import { Midi } from "@tonejs/midi";

export type MidiNote = { pitch: number; start: number; end: number; velocity: number };

/* OLED-on-black palette — high-chroma, single-hue-per-stem, tuned for contrast on ink. */
/* High-contrast solid instrument colours for OLED waveforms. Saturated and bright so a single
   hue reads clearly at 2px bar width on #0d0d0d. */
export const STEM_COLORS: Record<string, string> = {
  vocals: "#ffc63d",
  drums: "#ff5545",
  bass: "#a88bff",
  other: "#2ee6c8",
  guitar: "#5fe07f",
  piano: "#4db9ff",
  instrumental: "#2ee6c8",
  backing: "#2ee6c8",
  midi: "#ff7fb0",
  mix: "#ffffff",
};
export const TRACK_PALETTE = ["#ffc63d", "#ff5545", "#a88bff", "#5fe07f", "#4db9ff", "#2ee6c8", "#ff7fb0", "#e8e2d8"];
export const colorFor = (name: string, i = 0) => STEM_COLORS[name] ?? TRACK_PALETTE[i % TRACK_PALETTE.length];

export function parseMidi(data: ArrayBuffer): { notes: MidiNote[]; duration: number; name: string } {
  const midi = new Midi(data);
  const notes: MidiNote[] = [];
  for (const track of midi.tracks) {
    for (const n of track.notes) notes.push({ pitch: n.midi, start: n.time, end: n.time + n.duration, velocity: n.velocity });
  }
  notes.sort((a, b) => a.start - b.start);
  return { notes, duration: midi.duration, name: midi.tracks[0]?.name || midi.name || "MIDI" };
}

export async function fetchMidi(url: string) {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`MIDI request failed (${res.status})`);
  return parseMidi(await res.arrayBuffer());
}

/** Standard MIDI file (type 1) from note lists; times are absolute seconds at the given tempo. */
export function writeMidi(tracks: { name: string; notes: MidiNote[] }[], bpm: number): Blob {
  const midi = new Midi();
  midi.header.setTempo(bpm);
  for (const t of tracks) {
    const track = midi.addTrack();
    track.name = t.name;
    for (const n of t.notes) track.addNote({ midi: Math.max(0, Math.min(127, n.pitch)), time: Math.max(0, n.start), duration: Math.max(0.02, n.end - n.start), velocity: Math.max(0.05, Math.min(1, n.velocity)) });
  }
  return new Blob([new Uint8Array(midi.toArray())], { type: "audio/midi" });
}

export type WavOptions = { bits?: 16 | 24; from?: number; to?: number; normalize?: boolean };

/** PCM WAV, interleaved. Optional time range, 16/24-bit, and peak normalisation to -1 dBFS. */
export function encodeWav(buffer: AudioBuffer, o: WavOptions = {}): Blob {
  const channels = Math.min(2, buffer.numberOfChannels);
  const sr = buffer.sampleRate;
  const a = Math.max(0, Math.floor((o.from ?? 0) * sr));
  const b = Math.min(buffer.length, o.to !== undefined ? Math.floor(o.to * sr) : buffer.length);
  const frames = Math.max(0, b - a);
  const bytesPer = o.bits === 24 ? 3 : 2;
  const data = Array.from({ length: channels }, (_, c) => buffer.getChannelData(c));
  let gain = 1;
  if (o.normalize) {
    let peak = 0;
    for (const ch of data) for (let i = a; i < b; i++) peak = Math.max(peak, Math.abs(ch[i]));
    if (peak > 0) gain = 0.8913 / peak;
  }
  const size = 44 + frames * channels * bytesPer;
  const view = new DataView(new ArrayBuffer(size));
  const write = (at: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(at + i, s.charCodeAt(i));
  };
  write(0, "RIFF");
  view.setUint32(4, size - 8, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sr, true);
  view.setUint32(28, sr * channels * bytesPer, true);
  view.setUint16(32, channels * bytesPer, true);
  view.setUint16(34, bytesPer * 8, true);
  write(36, "data");
  view.setUint32(40, frames * channels * bytesPer, true);
  let at = 44;
  for (let i = a; i < b; i++) {
    for (let c = 0; c < channels; c++) {
      const s = Math.max(-1, Math.min(1, data[c][i] * gain));
      if (bytesPer === 2) {
        view.setInt16(at, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      } else {
        const n = Math.round(s < 0 ? s * 0x800000 : s * 0x7fffff);
        view.setUint8(at, n & 0xff);
        view.setUint8(at + 1, (n >> 8) & 0xff);
        view.setUint8(at + 2, (n >> 16) & 0xff);
      }
      at += bytesPer;
    }
  }
  return new Blob([view.buffer], { type: "audio/wav" });
}

export const PEAK_BLOCK = 256;

/** Mono min/max per 256-sample block, interleaved [min0, max0, min1, max1, …]. */
export function blockPeaks(buffer: AudioBuffer): Float32Array {
  const blocks = Math.ceil(buffer.length / PEAK_BLOCK);
  const out = new Float32Array(blocks * 2);
  const chans = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
  for (let b = 0; b < blocks; b++) {
    let min = 1;
    let max = -1;
    const end = Math.min(buffer.length, (b + 1) * PEAK_BLOCK);
    for (let i = b * PEAK_BLOCK; i < end; i++) {
      let v = 0;
      for (const ch of chans) v += ch[i];
      v /= chans.length;
      if (v < min) min = v;
      if (v > max) max = v;
    }
    out[b * 2] = min;
    out[b * 2 + 1] = max;
  }
  return out;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Download-safe file name: keeps letters and digits of any script, drops punctuation browsers reject. */
export const safeFilename = (name: string) => name.replace(/[^\p{L}\p{N} _.+()-]/gu, " ").replace(/\s+/g, " ").trim() || "audio";

export type LrcLine = { time: number; text: string };

/** Parse "[mm:ss.xx] line" into sorted timed lines. */
export function parseLrc(lrc: string): LrcLine[] {
  const out: LrcLine[] = [];
  for (const raw of lrc.split(/\r?\n/)) {
    const stamps = Array.from(raw.matchAll(/\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g));
    if (!stamps.length) continue;
    const text = raw.replace(/\[[^\]]*\]/g, "").trim();
    for (const m of stamps) {
      const frac = m[3] ? Number(m[3].padEnd(3, "0")) / 1000 : 0;
      out.push({ time: Number(m[1]) * 60 + Number(m[2]) + frac, text });
    }
  }
  return out.sort((a, b) => a.time - b.time);
}

export const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const noteName = (pitch: number) => `${NOTE_NAMES[pitch % 12]}${Math.floor(pitch / 12) - 1}`;

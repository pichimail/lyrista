/* Client-side audio helpers: WAV encoding, multi-resolution peaks, MIDI parsing, colours. */
import { Midi } from "@tonejs/midi";

export type MidiNote = { pitch: number; start: number; end: number; velocity: number };

/* OLED palette: pure-black surfaces, high-contrast solid phosphor hues. */
export const STEM_COLORS: Record<string, string> = {
  vocals: "#ffb454",
  drums: "#ff5c4d",
  bass: "#a78bfa",
  other: "#34e0c8",
  guitar: "#8be08b",
  piano: "#6fb7ff",
  midi: "#ff7ab8",
  mix: "#f2ead9",
};
export const TRACK_PALETTE = ["#e8b04b", "#e0603f", "#9d8cf0", "#5cc2b4", "#7fb77e", "#6fa8dc", "#e07a9b", "#c9c2b4"];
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

/** 16-bit PCM WAV, interleaved. */
export function encodeWav(buffer: AudioBuffer): Blob {
  const channels = Math.min(2, buffer.numberOfChannels);
  const frames = buffer.length;
  const bytes = 44 + frames * channels * 2;
  const view = new DataView(new ArrayBuffer(bytes));
  const write = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i));
  };
  write(0, "RIFF");
  view.setUint32(4, bytes - 8, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, frames * channels * 2, true);
  const data = Array.from({ length: channels }, (_, c) => buffer.getChannelData(c));
  let offset = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channels; c++) {
      const s = Math.max(-1, Math.min(1, data[c][i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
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

export const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const noteName = (pitch: number) => `${NOTE_NAMES[pitch % 12]}${Math.floor(pitch / 12) - 1}`;

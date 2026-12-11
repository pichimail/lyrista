"use client";

/* Original synthetic demo stems and authored MIDI, not a separation benchmark. */

import { MIDI_DEFAULTS, useWorkspace, type JobRef } from "@/components/workspace/store";
import { newClip, newTrack, normalizeProject, ops, useStudio, type Project } from "@/components/studio/store";

export const DEMO_JOB_ID = "dem0sampletrk"; // 12 chars, not hex — never collides with a real job id

export const DEMO_META = {
  title: "Lyrista Session 01",
  performer: "Original synthesized demo",
  license: "CC0-1.0",
  source: "local synthesized stems",
  excerpt: "30-second loop",
  duration: 30,
  bpm: 120,
  key: "C major",
  model: "Synthetic fixture",
  separationSeconds: 0,
};

export const DEMO_STEMS = ["vocals", "drums", "bass", "other"] as const;

export const DEMO_JOB: JobRef = {
  id: DEMO_JOB_ID,
  name: "Lyrista Session 01 — demo",
  model: "htdemucs_ft",
  createdAt: 1796851090826,
};

/** Local (non-worker) job. Lives in the same store as real jobs but is never proxied to the worker. */
export function seedDemoJob() {
  const s = useWorkspace.getState();
  if (s.history.some((h) => h.id === DEMO_JOB_ID) && s.jobs[DEMO_JOB_ID]) return false;
  s.mergeHistory([DEMO_JOB]);
  // A demo "job" entry the stem list can read without touching the worker.
  s.upsert({
    id: DEMO_JOB_ID,
    name: DEMO_JOB.name,
    model: DEMO_JOB.model,
    options: { shifts: 1, overlap: 0.25, two_stems: null, start: null, end: null },
    device: "cpu",
    status: "done",
    stage: "done",
    progress: 1,
    eta_seconds: null,
    detail: null,
    position: 0,
    created_at: DEMO_JOB.createdAt / 1000,
    started_at: null,
    finished_at: null,
    error: null,
    source: { type: "upload", filename: "lyrista-session-01.wav", url: null },
    result: {
      duration: DEMO_META.duration,
      sample_rate: 44100,
      stems: [...DEMO_STEMS],
      separation_seconds: DEMO_META.separationSeconds,
      total_seconds: DEMO_META.separationSeconds,
      bpm: DEMO_META.bpm,
      key: DEMO_META.key,
      key_confidence: 0.8,
      beats: 60,
      lufs: null,
      peak_db: null,
    },
    midi: { bass: { stem: "bass", notes: 60, seconds: 0, created_at: DEMO_JOB.createdAt / 1000, model: "Authored MIDI demo" }, vocals: { stem: "vocals", notes: 30, seconds: 0, created_at: DEMO_JOB.createdAt / 1000, model: "Authored MIDI demo" } },
  });
  return true;
}

/** Load peaks/MIDI for the demo from /public/demo into the same caches real jobs use. */
export async function loadDemoAssets(): Promise<Record<string, number[]>> {
  const out: Record<string, number[]> = {};
  await Promise.all(
    DEMO_STEMS.map(async (stem) => {
      try {
        const res = await fetch(`/demo/${stem}.peaks.json`, { cache: "force-cache" });
        if (!res.ok) return;
        const j = (await res.json()) as { peaks: number[] };
        out[stem] = j.peaks;
      } catch {
        /* missing asset — the stem simply has no waveform */
      }
    }),
  );
  return out;
}

export const demoStemUrl = (stem: string, format: "mp3" | "wav" = "mp3") => `/demo/${stem}.${format}`;
export const demoPeaksUrl = (stem: string) => `/demo/${stem}.peaks.json`;
export const demoMidiUrl = (stem: string) => `/demo/${stem}.mid`;

/** Studio project preloaded with the demo stems + transcribed MIDI. */
export function demoStudioProject(): Project {
  const p = normalizeProject({ name: "Lyrista Session 01 — demo", bpm: DEMO_META.bpm, snap: "1/4" });
  const tracks = DEMO_STEMS.map((stem, i) =>
    newTrack({
      name: stem,
      kind: "audio",
      color: ["#ffc63d", "#ff5545", "#a88bff", "#2ee6c8"][i % 4],
      clips: [newClip({ kind: "audio", name: stem, duration: DEMO_META.duration, source: `demo:${stem}` })],
    }),
  );
  tracks.push(
    newTrack({
      name: "bass midi",
      kind: "midi",
      color: "#ff7fb0",
      mute: true,
      clips: [newClip({ kind: "midi", name: "bass.mid", duration: DEMO_META.duration, notes: Array.from({ length: 60 }, (_, i) => ({ pitch: [48, 45, 41, 43][Math.floor(i / 4) % 4] - 12 + (i % 4 === 3 ? 12 : 0), start: i * 0.5, end: i * 0.5 + 0.42, velocity: 80 / 127 })) })],
    }),
  );
  return { ...p, tracks };
}

export const isDemoJob = (id: string | null) => id === DEMO_JOB_ID;
export { MIDI_DEFAULTS };

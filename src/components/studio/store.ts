"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { MidiNote } from "@/lib/audio";

export type Clip = { id: string; kind: "audio" | "midi"; name: string; start: number; offset: number; duration: number; source?: string; notes?: MidiNote[]; gain: number; fadeIn: number; fadeOut: number; rate: number; transpose: number };
export type Fx = { lpf: number; hpf: number; reverb: number; delay: number; chorus: number; phaser: number; drive: number; comp: number };
export type Track = { id: string; name: string; kind: "audio" | "midi"; color: string; gain: number; pan: number; mute: boolean; solo: boolean; fx: Fx; clips: Clip[] };
export type Snap = "off" | "bar" | "1/4" | "1/8" | "1/16";
export type Project = { name: string; bpm: number; snap: Snap; loop: { on: boolean; start: number; end: number }; tracks: Track[] };
export type Source = { url: string; label: string; status: "loading" | "ready" | "error"; duration?: number; error?: string };

export const uid = () => Math.random().toString(36).slice(2, 10);
export const DEFAULT_FX: Fx = { lpf: 20000, hpf: 20, reverb: 0, delay: 0, chorus: 0, phaser: 0, drive: 0, comp: 0.18 };
export const emptyProject = (): Project => ({ name: "Untitled session", bpm: 120, snap: "1/4", loop: { on: false, start: 0, end: 8 }, tracks: [] });
export const gridSeconds = (bpm: number, snap: Snap) => (snap === "off" ? 0 : (60 / bpm) * ({ bar: 4, "1/4": 1, "1/8": 0.5, "1/16": 0.25 } as const)[snap]);
export const snapTime = (t: number, bpm: number, snap: Snap) => {
  const g = gridSeconds(bpm, snap);
  return Math.max(0, g ? Math.round(t / g) * g : t);
};
export const projectEnd = (p: Project) => p.tracks.reduce((m, t) => t.clips.reduce((n, c) => Math.max(n, c.start + c.duration), m), 0);
export const clipDefaults = (c: Partial<Clip> & Pick<Clip, "id" | "kind" | "name" | "start" | "duration">): Clip => ({ offset: 0, gain: 1, fadeIn: 0, fadeOut: 0, rate: 1, transpose: 0, ...c });

/** Fills in fields added by later versions so restored projects keep working. */
export function normalizeProject(value: unknown): Project {
  const base = emptyProject();
  const p = (value ?? {}) as Partial<Project>;
  const tracks = Array.isArray(p.tracks) ? p.tracks : [];
  return {
    ...base,
    ...p,
    name: typeof p.name === "string" ? p.name : base.name,
    bpm: typeof p.bpm === "number" && p.bpm >= 30 && p.bpm <= 300 ? p.bpm : base.bpm,
    loop: { ...base.loop, ...(p.loop ?? {}) },
    tracks: tracks.map((t, i) => ({
      ...t,
      id: t.id || uid(),
      name: t.name || `Track ${i + 1}`,
      color: t.color || "#c9c2b4",
      gain: Number.isFinite(t.gain) ? t.gain : 0,
      pan: Number.isFinite(t.pan) ? t.pan : 0,
      fx: { ...DEFAULT_FX, ...(t.fx ?? {}) },
      clips: (Array.isArray(t.clips) ? t.clips : []).map((c) => clipDefaults(c)),
    })),
  };
}

type State = {
  project: Project;
  past: Project[];
  future: Project[];
  zoom: number;
  master: number;
  metronome: boolean;
  mp3Bitrate: number;
  selectedClip: string | null;
  selectedTrack: string | null;
  sources: Record<string, Source>;
  message: string | null;
  commit: (fn: (p: Project) => Project) => void;
  live: (fn: (p: Project) => Project) => void;
  checkpoint: () => void;
  undo: () => void;
  redo: () => void;
  setZoom: (z: number) => void;
  setMaster: (v: number) => void;
  setMetronome: (on: boolean) => void;
  setBitrate: (kbps: number) => void;
  select: (clip: string | null, track?: string | null) => void;
  setSource: (key: string, s: Source) => void;
  say: (m: string | null) => void;
};

const mapClip = (p: Project, id: string, fn: (c: Clip, t: Track) => Clip | Clip[] | null): Project => ({
  ...p,
  tracks: p.tracks.map((t) => ({
    ...t,
    clips: t.clips.flatMap((c) => {
      if (c.id !== id) return [c];
      const out = fn(c, t);
      return out === null ? [] : Array.isArray(out) ? out : [out];
    }),
  })),
});

const cloneTrack = (t: Track): Track => ({ ...t, id: uid(), name: `${t.name} copy`, clips: t.clips.map((c) => ({ ...c, id: uid() })) });

export const ops = {
  moveClip: (id: string, start: number) => (p: Project) => mapClip(p, id, (c) => ({ ...c, start: Math.max(0, start) })),
  trimClip: (id: string, patch: Partial<Pick<Clip, "start" | "offset" | "duration">>) => (p: Project) => mapClip(p, id, (c) => ({ ...c, ...patch })),
  setClip: (id: string, patch: Partial<Clip>) => (p: Project) => mapClip(p, id, (c) => ({ ...c, ...patch })),
  deleteClip: (id: string) => (p: Project) => mapClip(p, id, () => null),
  duplicateClip: (id: string) => (p: Project) => mapClip(p, id, (c) => [c, { ...c, id: uid(), start: c.start + c.duration }]),
  splitClip: (id: string, at: number) => (p: Project) =>
    mapClip(p, id, (c) => {
      const cut = at - c.start;
      if (cut <= 0.02 || cut >= c.duration - 0.02) return c;
      const left: Clip = { ...c, duration: cut, notes: c.notes?.filter((n) => n.start < cut).map((n) => ({ ...n, end: Math.min(n.end, cut) })) };
      const right: Clip = {
        ...c,
        id: uid(),
        start: at,
        offset: c.offset + cut,
        duration: c.duration - cut,
        notes: c.notes?.filter((n) => n.end > cut).map((n) => ({ ...n, start: Math.max(0, n.start - cut), end: n.end - cut })),
      };
      return [left, right];
    }),
  quantizeClip: (id: string) => (p: Project) =>
    mapClip(p, id, (c) => {
      if (c.kind !== "midi" || !c.notes) return c;
      const g = gridSeconds(p.bpm, p.snap === "off" || p.snap === "bar" ? "1/16" : p.snap);
      return { ...c, notes: c.notes.map((n) => { const s = Math.round(n.start / g) * g; const len = Math.max(g, Math.round((n.end - n.start) / g) * g); return { ...n, start: s, end: s + len }; }) };
    }),
  updateTrack: (id: string, patch: Partial<Track>) => (p: Project) => ({ ...p, tracks: p.tracks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }),
  setFx: (id: string, patch: Partial<Fx>) => (p: Project) => ({ ...p, tracks: p.tracks.map((t) => (t.id === id ? { ...t, fx: { ...t.fx, ...patch } } : t)) }),
  removeTrack: (id: string) => (p: Project) => ({ ...p, tracks: p.tracks.filter((t) => t.id !== id) }),
  duplicateTrack: (id: string) => (p: Project) => ({ ...p, tracks: p.tracks.flatMap((t) => (t.id === id ? [t, cloneTrack(t)] : [t])) }),
  moveTrack: (id: string, dir: -1 | 1) => (p: Project) => {
    const i = p.tracks.findIndex((t) => t.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= p.tracks.length) return p;
    const tracks = [...p.tracks];
    [tracks[i], tracks[j]] = [tracks[j], tracks[i]];
    return { ...p, tracks };
  },
  addTrack: (track: Track) => (p: Project) => ({ ...p, tracks: [...p.tracks, track] }),
};

export const useStudio = create<State>()(
  persist(
    (set, get) => ({
      project: emptyProject(),
      past: [],
      future: [],
      zoom: 60,
      master: 1,
      metronome: false,
      mp3Bitrate: 320,
      selectedClip: null,
      selectedTrack: null,
      sources: {},
      message: null,
      commit: (fn) => set((s) => ({ past: [...s.past.slice(-49), s.project], future: [], project: fn(s.project) })),
      live: (fn) => set((s) => ({ project: fn(s.project) })),
      checkpoint: () => set((s) => ({ past: [...s.past.slice(-49), s.project], future: [] })),
      undo: () => {
        const { past, project, future } = get();
        if (!past.length) return;
        set({ project: past[past.length - 1], past: past.slice(0, -1), future: [project, ...future].slice(0, 50) });
      },
      redo: () => {
        const { past, project, future } = get();
        if (!future.length) return;
        set({ project: future[0], future: future.slice(1), past: [...past, project] });
      },
      setZoom: (z) => set({ zoom: Math.min(800, Math.max(8, z)) }),
      setMaster: (v) => set({ master: Math.min(1.5, Math.max(0, v)) }),
      setMetronome: (metronome) => set({ metronome }),
      setBitrate: (mp3Bitrate) => set({ mp3Bitrate }),
      select: (selectedClip, track) => set((s) => ({ selectedClip, selectedTrack: track === undefined ? s.selectedTrack : track })),
      setSource: (key, src) => set((s) => ({ sources: { ...s.sources, [key]: src } })),
      say: (message) => set({ message }),
    }),
    {
      name: "lyrista:studio",
      skipHydration: true,
      partialize: (s) => ({ project: s.project, zoom: s.zoom, master: s.master, metronome: s.metronome, mp3Bitrate: s.mp3Bitrate }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        return { ...current, ...p, project: normalizeProject(p.project) };
      },
    },
  ),
);

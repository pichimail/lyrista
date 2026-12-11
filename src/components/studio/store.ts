"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { MidiNote } from "@/lib/audio";

export type Wave = "triangle" | "sawtooth" | "square" | "sine";
export type Clip = {
  id: string;
  kind: "audio" | "midi";
  name: string;
  start: number;
  offset: number;
  duration: number;
  source?: string;
  notes?: MidiNote[];
  gain: number;
  fadeIn: number;
  fadeOut: number;
  reverse: boolean;
};
export type Track = {
  id: string;
  name: string;
  kind: "audio" | "midi";
  color: string;
  gain: number;
  pan: number;
  mute: boolean;
  solo: boolean;
  clips: Clip[];
  eq: { low: number; mid: number; high: number };
  comp: { on: boolean; threshold: number };
  reverb: number;
  delay: number;
  wave: Wave;
  plugins: PluginState;
};
export type PluginId = "distortion" | "chorus" | "phaser" | "bitcrusher" | "autofilter" | "tremolo";
export type PluginState = Record<PluginId, { on: boolean; amount: number }>;
export const PLUGIN_IDS: PluginId[] = ["distortion", "chorus", "phaser", "bitcrusher", "autofilter", "tremolo"];
export const PLUGIN_LABELS: Record<PluginId, string> = { distortion: "Drive", chorus: "Chorus", phaser: "Phaser", bitcrusher: "Crush", autofilter: "Wah", tremolo: "Tremolo" };
export const newPlugins = (): PluginState => Object.fromEntries(PLUGIN_IDS.map((id) => [id, { on: false, amount: 0.3 }])) as PluginState;
export type Marker = { id: string; time: number };
export type Snap = "off" | "bar" | "1/4" | "1/8" | "1/16";
export type Project = {
  name: string;
  bpm: number;
  snap: Snap;
  loop: { on: boolean; start: number; end: number };
  tracks: Track[];
  master: { gain: number; limiter: boolean };
  metronome: boolean;
  markers: Marker[];
  fx: { decay: number; feedback: number };
};
export type Source = { url: string; label: string; status: "loading" | "ready" | "error"; duration?: number; error?: string };

export const uid = () => Math.random().toString(36).slice(2, 10);

export const newClip = (c: Partial<Clip> & Pick<Clip, "kind" | "name" | "duration">): Clip => ({ id: uid(), start: 0, offset: 0, gain: 0, fadeIn: 0, fadeOut: 0, reverse: false, ...c });

export const newTrack = (t: Partial<Track> & Pick<Track, "name" | "kind" | "color">): Track => ({
  id: uid(),
  gain: 0,
  pan: 0,
  mute: false,
  solo: false,
  clips: [],
  eq: { low: 0, mid: 0, high: 0 },
  comp: { on: false, threshold: -24 },
  reverb: 0,
  delay: 0,
  wave: "triangle",
  plugins: newPlugins(),
  ...t,
});

export const emptyProject = (): Project => ({
  name: "Untitled session",
  bpm: 120,
  snap: "1/4",
  loop: { on: false, start: 0, end: 8 },
  tracks: [],
  master: { gain: 0, limiter: true },
  metronome: false,
  markers: [],
  fx: { decay: 2.2, feedback: 0.35 },
});

/** Fill defaults on projects saved by older versions or loaded from a file. */
export function normalizeProject(raw: unknown): Project {
  const base = emptyProject();
  const p = (raw && typeof raw === "object" ? raw : {}) as Partial<Project>;
  const tracks = Array.isArray(p.tracks) ? p.tracks : [];
  return {
    ...base,
    ...p,
    loop: { ...base.loop, ...(p.loop ?? {}) },
    master: { ...base.master, ...(p.master ?? {}) },
    fx: { ...base.fx, ...(p.fx ?? {}) },
    metronome: Boolean(p.metronome),
    markers: Array.isArray(p.markers) ? p.markers : [],
    tracks: tracks.map((t) => {
      const d = newTrack({ name: t.name ?? "Track", kind: t.kind ?? "audio", color: t.color ?? "#c9c2b4" });
      return {
        ...d,
        ...t,
        eq: { ...d.eq, ...(t.eq ?? {}) },
        comp: { ...d.comp, ...(t.comp ?? {}) },
        plugins: { ...newPlugins(), ...(t.plugins ?? {}) },
        clips: (t.clips ?? []).map((c) => ({ ...newClip({ kind: c.kind, name: c.name, duration: c.duration }), ...c })),
      };
    }),
  };
}

export const gridSeconds = (bpm: number, snap: Snap) => (snap === "off" ? 0 : (60 / bpm) * ({ bar: 4, "1/4": 1, "1/8": 0.5, "1/16": 0.25 } as const)[snap]);
export const snapTime = (t: number, bpm: number, snap: Snap) => {
  const g = gridSeconds(bpm, snap);
  return Math.max(0, g ? Math.round(t / g) * g : t);
};
export const projectEnd = (p: Project) => p.tracks.reduce((m, t) => t.clips.reduce((n, c) => Math.max(n, c.start + c.duration), m), 0);
export const findClip = (p: Project, id: string | null) => {
  if (!id) return undefined;
  for (const t of p.tracks) {
    const c = t.clips.find((x) => x.id === id);
    if (c) return { clip: c, track: t };
  }
  return undefined;
};

type State = {
  project: Project;
  past: Project[];
  future: Project[];
  zoom: number;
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

export const ops = {
  moveClip: (id: string, start: number) => (p: Project) => mapClip(p, id, (c) => ({ ...c, start: Math.max(0, start) })),
  /** Move a clip in time and, when the target track has the same kind, across tracks. */
  placeClip: (id: string, trackId: string, start: number) => (p: Project) => {
    const found = findClip(p, id);
    if (!found) return p;
    const target = p.tracks.find((t) => t.id === trackId);
    const dest = target && target.kind === found.clip.kind ? trackId : found.track.id;
    const next = { ...found.clip, start: Math.max(0, start) };
    return {
      ...p,
      tracks: p.tracks.map((t) => {
        let clips = t.clips;
        if (t.id === found.track.id) clips = clips.filter((c) => c.id !== id);
        if (t.id === dest) clips = [...clips, next];
        return clips === t.clips ? t : { ...t, clips };
      }),
    };
  },
  updateClip: (id: string, patch: Partial<Clip>) => (p: Project) => mapClip(p, id, (c) => ({ ...c, ...patch })),
  trimClip: (id: string, patch: Partial<Pick<Clip, "start" | "offset" | "duration">>) => (p: Project) => mapClip(p, id, (c) => ({ ...c, ...patch })),
  deleteClip: (id: string) => (p: Project) => mapClip(p, id, () => null),
  duplicateClip: (id: string) => (p: Project) => mapClip(p, id, (c) => [c, { ...c, id: uid(), start: c.start + c.duration }]),
  splitClip: (id: string, at: number) => (p: Project) =>
    mapClip(p, id, (c) => {
      const cut = at - c.start;
      if (cut <= 0.02 || cut >= c.duration - 0.02) return c;
      const left: Clip = { ...c, duration: cut, fadeOut: 0, notes: c.notes?.filter((n) => n.start < cut).map((n) => ({ ...n, end: Math.min(n.end, cut) })) };
      const right: Clip = {
        ...c,
        id: uid(),
        start: at,
        offset: c.offset + cut,
        duration: c.duration - cut,
        fadeIn: 0,
        notes: c.notes?.filter((n) => n.end > cut).map((n) => ({ ...n, start: Math.max(0, n.start - cut), end: n.end - cut })),
      };
      return [left, right];
    }),
  quantizeClip: (id: string) => (p: Project) =>
    mapClip(p, id, (c) => {
      if (c.kind !== "midi" || !c.notes) return c;
      const g = gridSeconds(p.bpm, p.snap === "off" || p.snap === "bar" ? "1/16" : p.snap);
      return {
        ...c,
        notes: c.notes.map((n) => {
          const s = Math.round(n.start / g) * g;
          return { ...n, start: s, end: s + Math.max(g, Math.round((n.end - n.start) / g) * g) };
        }),
      };
    }),
  transposeClip: (id: string, semitones: number) => (p: Project) =>
    mapClip(p, id, (c) => (c.notes ? { ...c, notes: c.notes.map((n) => ({ ...n, pitch: Math.max(0, Math.min(127, n.pitch + semitones)) })) } : c)),
  updateTrack: (id: string, patch: Partial<Track>) => (p: Project) => ({ ...p, tracks: p.tracks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }),
  removeTrack: (id: string) => (p: Project) => ({ ...p, tracks: p.tracks.filter((t) => t.id !== id) }),
  addTrack: (track: Track) => (p: Project) => ({ ...p, tracks: [...p.tracks, track] }),
  duplicateTrack: (id: string) => (p: Project) => {
    const i = p.tracks.findIndex((t) => t.id === id);
    if (i < 0) return p;
    const src = p.tracks[i];
    const copy: Track = { ...src, id: uid(), name: `${src.name} copy`, clips: src.clips.map((c) => ({ ...c, id: uid() })) };
    return { ...p, tracks: [...p.tracks.slice(0, i + 1), copy, ...p.tracks.slice(i + 1)] };
  },
  moveTrack: (id: string, dir: -1 | 1) => (p: Project) => {
    const i = p.tracks.findIndex((t) => t.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= p.tracks.length) return p;
    const tracks = [...p.tracks];
    [tracks[i], tracks[j]] = [tracks[j], tracks[i]];
    return { ...p, tracks };
  },
  addMarker: (time: number) => (p: Project) => ({ ...p, markers: [...p.markers, { id: uid(), time: Math.max(0, time) }].sort((a, b) => a.time - b.time) }),
  removeMarker: (id: string) => (p: Project) => ({ ...p, markers: p.markers.filter((m) => m.id !== id) }),
};

export const useStudio = create<State>()(
  persist(
    (set, get) => ({
      project: emptyProject(),
      past: [],
      future: [],
      zoom: 60,
      selectedClip: null,
      selectedTrack: null,
      sources: {},
      message: null,
      commit: (fn) => set((s) => ({ past: [...s.past.slice(-49), s.project], future: [], project: fn(s.project) })),
      live: (fn) => set((s) => ({ project: fn(s.project) })),
      checkpoint: () => set((s) => (s.past[s.past.length - 1] === s.project ? s : { past: [...s.past.slice(-49), s.project], future: [] })),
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
      select: (selectedClip, track) => set((s) => ({ selectedClip, selectedTrack: track === undefined ? s.selectedTrack : track })),
      setSource: (key, src) => set((s) => ({ sources: { ...s.sources, [key]: src } })),
      say: (message) => set({ message }),
    }),
    {
      name: "lyrista:studio",
      version: 2,
      skipHydration: true,
      partialize: (s) => ({ project: s.project, zoom: s.zoom }),
      migrate: (persisted) => {
        const p = (persisted ?? {}) as { project?: unknown; zoom?: number };
        return { project: normalizeProject(p.project), zoom: p.zoom ?? 60 };
      },
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as { project?: unknown; zoom?: number };
        return { ...current, project: normalizeProject(p.project ?? current.project), zoom: p.zoom ?? current.zoom };
      },
    },
  ),
);

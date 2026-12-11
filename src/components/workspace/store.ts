"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Health, Job } from "@/lib/worker-client";

export type JobRef = { id: string; name: string; model: string; createdAt: number };
export type MidiState = { status: "running" | "done" | "error"; error?: string };
export type MidiOpts = { onset: number; frame: number; minNote: number; bends: boolean };
export type Tab = "new" | "jobs" | "stems" | "midi";

export const MIDI_DEFAULTS: MidiOpts = { onset: 0.5, frame: 0.3, minNote: 58, bends: false };

type State = {
  health: Health | null | undefined;
  history: JobRef[];
  jobs: Record<string, Job>;
  missing: Record<string, boolean>;
  selected: string | null;
  labels: Record<string, string>;
  hidden: Record<string, boolean>;
  midi: Record<string, MidiState>;
  midiOpts: MidiOpts;
  focusStem: string | null;
  time: number;
  tab: Tab;
  account: boolean;
  setHealth: (h: Health | null) => void;
  addJob: (job: Job) => void;
  mergeHistory: (refs: JobRef[]) => void;
  forget: (id: string) => void;
  renameJob: (id: string, name: string) => void;
  select: (id: string | null) => void;
  upsert: (job: Job) => void;
  markMissing: (id: string) => void;
  setLabel: (key: string, label: string) => void;
  setHidden: (key: string, hidden: boolean) => void;
  setMidi: (key: string, s: MidiState) => void;
  setMidiOpts: (patch: Partial<MidiOpts>) => void;
  setFocusStem: (stem: string | null) => void;
  setTime: (t: number) => void;
  setTab: (t: Tab) => void;
  setAccount: (v: boolean) => void;
};

export const useWorkspace = create<State>()(
  persist(
    (set) => ({
      health: undefined,
      history: [],
      jobs: {},
      missing: {},
      selected: null,
      labels: {},
      hidden: {},
      midi: {},
      midiOpts: MIDI_DEFAULTS,
      focusStem: null,
      time: 0,
      tab: "new",
      account: false,
      setHealth: (health) => set({ health }),
      addJob: (job) =>
        set((s) => ({
          history: [{ id: job.id, name: job.name, model: job.model, createdAt: Math.round(job.created_at * 1000) }, ...s.history.filter((h) => h.id !== job.id)],
          jobs: { ...s.jobs, [job.id]: job },
          selected: job.id,
          tab: "stems",
        })),
      mergeHistory: (refs) =>
        set((s) => {
          const map = new Map(s.history.map((h) => [h.id, h]));
          for (const r of refs) if (!map.has(r.id)) map.set(r.id, r);
          return { history: [...map.values()].sort((a, b) => b.createdAt - a.createdAt) };
        }),
      forget: (id) =>
        set((s) => {
          const jobs = { ...s.jobs };
          delete jobs[id];
          return { history: s.history.filter((h) => h.id !== id), jobs, selected: s.selected === id ? null : s.selected };
        }),
      renameJob: (id, name) => set((s) => ({ history: s.history.map((h) => (h.id === id ? { ...h, name } : h)) })),
      select: (selected) => set({ selected, focusStem: null, time: 0, tab: selected ? "stems" : "new" }),
      upsert: (job) => set((s) => ({ jobs: { ...s.jobs, [job.id]: job } })),
      markMissing: (id) => set((s) => ({ missing: { ...s.missing, [id]: true } })),
      setLabel: (key, label) => set((s) => ({ labels: { ...s.labels, [key]: label } })),
      setHidden: (key, hidden) => set((s) => ({ hidden: { ...s.hidden, [key]: hidden } })),
      setMidi: (key, m) => set((s) => ({ midi: { ...s.midi, [key]: m } })),
      setMidiOpts: (patch) => set((s) => ({ midiOpts: { ...s.midiOpts, ...patch } })),
      setFocusStem: (focusStem) => set({ focusStem }),
      setTime: (time) => set({ time }),
      setTab: (tab) => set({ tab }),
      setAccount: (account) => set({ account }),
    }),
    {
      name: "lyrista:jobs",
      skipHydration: true,
      partialize: (s) => ({ history: s.history, labels: s.labels, hidden: s.hidden, midiOpts: s.midiOpts }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        return { ...current, ...p, midiOpts: { ...MIDI_DEFAULTS, ...(p.midiOpts ?? {}) } };
      },
    },
  ),
);

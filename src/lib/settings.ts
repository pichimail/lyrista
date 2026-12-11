"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Accent = "ember" | "gold" | "violet" | "mint" | "sky" | "rose";
export type ByokKeys = Record<string, string>;

export const ACCENTS: Record<Accent, { label: string; ink: string; accent: string; accentSoft: string }> = {
  ember: { label: "Amber", ink: "#080808", accent: "#f5c76a", accentSoft: "#d9a340" },
  gold: { label: "Ember", ink: "#080808", accent: "#ff7a45", accentSoft: "#d95a2b" },
  violet: { label: "Violet", ink: "#080808", accent: "#a895ff", accentSoft: "#8471e6" },
  mint: { label: "Mint", ink: "#080808", accent: "#45dcc5", accentSoft: "#2bb9a4" },
  sky: { label: "Sky", ink: "#080808", accent: "#61b9ff", accentSoft: "#3f97db" },
  rose: { label: "Rose", ink: "#080808", accent: "#f28bc0", accentSoft: "#d06a9f" },
};

export type Settings = {
  accent: Accent;
  reducedMotion: boolean;
  volumeBoost: boolean; // 200% output
  byok: ByokKeys; // provider -> key, stored only in this browser
  lyricsEndpoint: string; // BYOK: custom LRCLIB-compatible lyrics API
  set: (patch: Partial<Omit<Settings, "set">>) => void;
};

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      accent: "ember",
      reducedMotion: false,
      volumeBoost: false,
      byok: {},
      lyricsEndpoint: "",
      set: (patch) => set(patch),
    }),
    { name: "lyrista:settings", version: 2, partialize: (s) => ({ accent: s.accent, reducedMotion: s.reducedMotion, volumeBoost: s.volumeBoost }), migrate: (raw) => { const p = (raw ?? {}) as Partial<Settings>; return { accent: p.accent ?? "ember", reducedMotion: Boolean(p.reducedMotion), volumeBoost: Boolean(p.volumeBoost) }; } },
  ),
);

/** Apply accent + reduced motion to the document. Call once from the app layout. */
export function applySettings(s: Pick<Settings, "accent" | "reducedMotion">) {
  const a = ACCENTS[s.accent] ?? ACCENTS.ember;
  const root = document.documentElement;
  root.style.setProperty("--accent", a.accent);
  root.style.setProperty("--accent-soft", a.accentSoft);
  root.style.setProperty("--app-ink", a.ink);
  root.dataset.reducedMotion = s.reducedMotion ? "true" : "false";
  root.classList.toggle("reduce-motion", s.reducedMotion);
}

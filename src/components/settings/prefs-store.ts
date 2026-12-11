"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Accent = "crimson" | "ember" | "violet" | "teal" | "mono";
export type MotionPref = "system" | "on" | "off";

export const ACCENTS: { id: Accent; label: string; swatch: string }[] = [
  { id: "crimson", label: "Crimson", swatch: "#820f1e" },
  { id: "ember", label: "Ember", swatch: "#c2361b" },
  { id: "violet", label: "Violet", swatch: "#7c5cf0" },
  { id: "teal", label: "Teal", swatch: "#0f766e" },
  { id: "mono", label: "Mono", swatch: "#1c1718" },
];

type Prefs = {
  name: string;
  accent: Accent;
  motion: MotionPref;
  /** Output gain multiplier, 1–2 (100–200%). */
  boost: number;
  byok: { openai: string; replicate: string; huggingface: string };
  localKey: string | null;
  set: (patch: Partial<Omit<Prefs, "set">>) => void;
};

export const usePrefs = create<Prefs>()(
  persist(
    (set) => ({
      name: "",
      accent: "crimson",
      motion: "system",
      boost: 1,
      byok: { openai: "", replicate: "", huggingface: "" },
      localKey: null,
      set: (patch) => set(patch),
    }),
    { name: "lyrista:prefs", version: 2, partialize: (s) => ({name:s.name,accent:s.accent,motion:s.motion,boost:s.boost}), migrate: (raw) => { const p=(raw??{}) as Partial<Prefs>; return {name:p.name??"",accent:p.accent??"crimson",motion:p.motion??"system",boost:p.boost??1}; } },
  ),
);

/** Applies side effects to <html> and notifies the audio boost graph. */
export function applyPrefs(p: Pick<Prefs, "accent" | "motion" | "boost">) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.accent = p.accent;
  const reduce = p.motion === "on" ? true : p.motion === "off" ? false : window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.dataset.motion = reduce ? "reduced" : "full";
  window.dispatchEvent(new CustomEvent("lyrista:boost", { detail: p.boost }));
}

export function initialsOf(name: string, email?: string | null) {
  const src = name.trim() || (email ? email.split("@")[0] : "");
  const parts = src.split(/[\s._-]+/).filter(Boolean);
  return (parts.length ? parts.slice(0, 2).map((x) => x[0]) : ["L"]).join("").toUpperCase();
}

export function makeLocalKey() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return `lyr_${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

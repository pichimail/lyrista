"use client";

import { useEffect } from "react";
import { applyPrefs, usePrefs } from "./prefs-store";

/** Mounted once in the root layout: re-applies theme/motion/boost when prefs change or the OS setting changes. */
export function PrefsHost() {
  const prefs = usePrefs();
  useEffect(() => {
    applyPrefs(prefs);
  }, [prefs.accent, prefs.motion, prefs.boost]);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => applyPrefs(usePrefs.getState());
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return null;
}

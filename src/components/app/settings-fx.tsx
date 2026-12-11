"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { applySettings, useSettings } from "@/lib/settings";

/** Applies persisted settings and wraps in-view navigation in a crossfade (View Transitions API). */
export function SettingsFx() {
  const s = useSettings();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    applySettings(s);
  }, [s]);

  useEffect(() => {
    // Crossfade on in-app navigations when the browser supports it and motion is allowed.
    const links = document.querySelectorAll<HTMLAnchorElement>("a[href^='/']:not([target])");
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest("a[href^='/']");
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const href = a.getAttribute("href") ?? "";
      if (!href || href.startsWith("#") || a.hasAttribute("download")) return;
      e.preventDefault();
      const nav = () => router.push(href);
      if (s.reducedMotion || !("startViewTransition" in document)) nav();
      else document.startViewTransition(nav);
    };
    for (const a of links) a.addEventListener("click", onClick);
    return () => {
      for (const a of links) a.removeEventListener("click", onClick);
    };
  }, [router, pathname, s.reducedMotion]);

  return null;
}

"use client";

import { useEffect, useRef } from "react";
import type { StudioEngine } from "./engine";

/** OLED spectrum visualiser fed by the master Tone.Analyser. */
export function Visualizer({ engine }: { engine: StudioEngine }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let raf = 0;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const bins = engine.spectrum();
      const n = bins.length;
      const gap = 3;
      const bw = (w - gap * (n - 1)) / n;
      for (let i = 0; i < n; i++) {
        const v = Math.max(0, Math.min(1, ((bins[i] as number) + 90) / 80));
        const bh = Math.max(2, v * (h - 8));
        const hot = i / n;
        ctx.fillStyle = hot < 0.55 ? "#f2ead9" : hot < 0.8 ? "#e0603f" : "#ff5c4d";
        ctx.globalAlpha = 0.35 + v * 0.65;
        ctx.fillRect(i * (bw + gap), h - bh, bw, bh);
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [engine]);
  return (
    <div className="relative h-full min-h-[120px] w-full p-3">
      <canvas ref={ref} aria-label="Master spectrum visualizer" role="img" className="h-full w-full" />
    </div>
  );
}

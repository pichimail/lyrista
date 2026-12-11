"use client";

import { useEffect, useRef, useState } from "react";
import { noteName, type MidiNote } from "@/lib/audio";
import { cn } from "@/lib/shared";

/** Canvas piano roll, DPR-aware, auto-fitted pitch range. Playhead is a DOM line (cheap per-frame updates). */
export function PianoRoll({ notes, duration, time = 0, color = "#9d8cf0", className, label = "Piano roll" }: { notes: MidiNote[]; duration: number; time?: number; color?: string; className?: string; label?: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setSize({ w: Math.round(entry.contentRect.width), h: Math.round(entry.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !size.w || !size.h) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size.w * dpr;
    canvas.height = size.h * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.w, size.h);
    if (!notes.length || !duration) return;
    let lo = 127;
    let hi = 0;
    for (const n of notes) {
      lo = Math.min(lo, n.pitch);
      hi = Math.max(hi, n.pitch);
    }
    lo = Math.max(0, lo - 2);
    hi = Math.min(127, Math.max(hi + 2, lo + 14));
    const rows = hi - lo + 1;
    const rowH = size.h / rows;
    const gutter = 30;
    const w = size.w - gutter;
    for (let p = lo; p <= hi; p++) {
      const y = (hi - p) * rowH;
      const black = [1, 3, 6, 8, 10].includes(p % 12);
      if (black) {
        ctx.fillStyle = "rgba(255,255,255,0.025)";
        ctx.fillRect(gutter, y, w, rowH);
      }
      if (p % 12 === 0) {
        ctx.fillStyle = "rgba(255,255,255,0.09)";
        ctx.fillRect(gutter, y + rowH - 0.5, w, 0.5);
        if (rowH * 12 > 26) {
          ctx.fillStyle = "rgba(246,239,231,0.45)";
          ctx.font = "9px ui-monospace, monospace";
          ctx.fillText(noteName(p), 2, y + rowH - 2);
        }
      }
    }
    for (const n of notes) {
      const x = gutter + (n.start / duration) * w;
      const nw = Math.max(1.5, ((n.end - n.start) / duration) * w);
      const y = (hi - n.pitch) * rowH;
      ctx.globalAlpha = 0.45 + 0.55 * Math.min(1, n.velocity);
      ctx.fillStyle = color;
      ctx.fillRect(x, y + 0.5, nw, Math.max(1.5, rowH - 1));
    }
    ctx.globalAlpha = 1;
  }, [notes, duration, size, color]);

  const pct = duration ? Math.min(100, (time / duration) * 100) : 0;
  return (
    <div ref={wrapRef} role="img" aria-label={`${label}: ${notes.length} notes`} className={cn("relative h-full w-full overflow-hidden", className)}>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      {duration ? <div aria-hidden className="absolute inset-y-0 w-px bg-cream-100/70" style={{ left: `calc(30px + (100% - 30px) * ${pct / 100})` }} /> : null}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { noteName } from "@/lib/audio";
import { snapTime, useStudio, type Clip } from "./store";

const LO = 36;
const HI = 84;
const GUT = 30;

/** Editable piano roll for a MIDI clip: click empty space to add a note, click a note to remove it. */
export function MidiEditor({ clip, color, bpm }: { clip: Clip; color: string; bpm: number }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const { live, checkpoint } = useStudio();
  const notes = clip.notes ?? [];
  const rows = HI - LO + 1;
  const grid = Math.max(0.02, snapTime(60 / bpm / 4, bpm, "1/16"));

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
    const rowH = size.h / rows;
    const w = Math.max(1, size.w - GUT);
    for (let p = LO; p <= HI; p++) {
      const y = (HI - p) * rowH;
      if ([1, 3, 6, 8, 10].includes(p % 12)) {
        ctx.fillStyle = "rgba(255,255,255,0.03)";
        ctx.fillRect(GUT, y, w, rowH);
      }
      if (p % 12 === 0) {
        ctx.fillStyle = "rgba(255,255,255,0.1)";
        ctx.fillRect(GUT, y + rowH - 0.5, w, 0.5);
        ctx.fillStyle = "rgba(246,239,231,0.5)";
        ctx.font = "9px ui-monospace, monospace";
        ctx.fillText(noteName(p), 2, y + rowH - 1);
      }
    }
    const step = Math.max(1, Math.round(grid / (clip.duration / w)));
    ctx.fillStyle = "rgba(255,255,255,0.05)";
    for (let i = 0; i * grid <= clip.duration; i += step) ctx.fillRect(GUT + ((i * grid) / clip.duration) * w, 0, 0.5, size.h);
    for (const n of notes) {
      const x = GUT + (n.start / clip.duration) * w;
      const nw = Math.max(2, ((n.end - n.start) / clip.duration) * w);
      ctx.globalAlpha = 0.5 + 0.5 * Math.min(1, n.velocity);
      ctx.fillStyle = color;
      ctx.fillRect(x, (HI - n.pitch) * rowH, nw, Math.max(2, rowH - 0.5));
    }
    ctx.globalAlpha = 1;
  }, [notes, clip.duration, size, color, rows, grid]);

  const at = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const t = ((e.clientX - r.left - GUT) / Math.max(1, r.width - GUT)) * clip.duration;
    const pitch = Math.min(HI, Math.max(LO, Math.round(HI - (e.clientY - r.top) / (r.height / rows))));
    return { t: Math.max(0, Math.min(Math.max(0, clip.duration - grid), snapTime(t, bpm, "1/16"))), pitch };
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    const { t, pitch } = at(e);
    const hit = notes.find((n) => n.pitch === pitch && t >= n.start - 0.01 && t <= n.end + 0.01);
    checkpoint();
    if (hit) live((p) => ({ ...p, tracks: p.tracks.map((tr) => ({ ...tr, clips: tr.clips.map((c) => (c.id === clip.id ? { ...c, notes: (c.notes ?? []).filter((n) => n !== hit) } : c)) })) }));
    else live((p) => ({ ...p, tracks: p.tracks.map((tr) => ({ ...tr, clips: tr.clips.map((c) => (c.id === clip.id ? { ...c, notes: [...(c.notes ?? []), { pitch, start: t, end: Math.min(clip.duration, t + grid), velocity: 0.8 }] } : c)) })) }));
  };

  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden">
      <canvas
        ref={canvasRef}
        onPointerDown={onPointerDown}
        role="application"
        aria-label={`${clip.name} note editor, ${notes.length} notes. Click to add or remove a note.`}
        className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
      />
    </div>
  );
}

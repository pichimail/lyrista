"use client";

import { Copy, Music2, Scissors, Trash2, Wand2, Waves } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { PEAK_BLOCK } from "@/lib/audio";
import { cn } from "@/lib/shared";
import { ContextActions } from "../kit";
import type { StudioEngine } from "./engine";
import { gridSeconds, ops, projectEnd, snapTime, useStudio, type Clip, type Track } from "./store";

const LANE = 68;
const RULER = 28;

/** Draws only the visible slice of a clip, at device pixel ratio, from block peaks or raw samples. */
function ClipCanvas({ clip, engine, pps, viewLeft, viewWidth, left, color, ready }: { clip: Clip; engine: StudioEngine; pps: number; viewLeft: number; viewWidth: number; left: number; color: string; ready: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const width = clip.duration * pps;
  const from = Math.max(0, viewLeft - left);
  const to = Math.min(width, viewLeft + viewWidth - left);
  const sliceW = Math.max(0, Math.ceil(to - from));
  const h = LANE - 22;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !sliceW) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.min(16384, Math.ceil(sliceW * dpr));
    canvas.height = Math.ceil(h * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, sliceW, h);
    ctx.fillStyle = color;
    const mid = h / 2;
    if (clip.kind === "audio" && clip.source) {
      const buf = engine.buffers.get(clip.source);
      const peaks = engine.peaks.get(clip.source);
      if (!buf || !peaks) return;
      const sr = buf.sampleRate;
      const spp = sr / pps;
      const raw = spp < PEAK_BLOCK ? buf.getChannelData(0) : null;
      for (let x = 0; x < sliceW; x++) {
        const t0 = clip.offset + (from + x) / pps;
        let min = 0;
        let max = 0;
        if (raw) {
          const s0 = Math.floor(t0 * sr);
          const s1 = Math.max(s0 + 1, Math.floor((t0 + 1 / pps) * sr));
          min = 1;
          max = -1;
          for (let i = s0; i < s1 && i < raw.length; i++) {
            const v = raw[i];
            if (v < min) min = v;
            if (v > max) max = v;
          }
          if (min > max) min = max = 0;
        } else {
          const b0 = Math.floor((t0 * sr) / PEAK_BLOCK);
          const b1 = Math.max(b0 + 1, Math.floor(((t0 + 1 / pps) * sr) / PEAK_BLOCK));
          for (let b = b0; b < b1 && b * 2 + 1 < peaks.length; b++) {
            if (peaks[b * 2] < min) min = peaks[b * 2];
            if (peaks[b * 2 + 1] > max) max = peaks[b * 2 + 1];
          }
        }
        const y0 = mid - max * mid * 0.95;
        const y1 = mid - min * mid * 0.95;
        ctx.fillRect(x, y0, 1, Math.max(1, y1 - y0));
      }
    } else if (clip.kind === "midi" && clip.notes?.length) {
      let lo = 127;
      let hi = 0;
      for (const n of clip.notes) {
        lo = Math.min(lo, n.pitch);
        hi = Math.max(hi, n.pitch);
      }
      const rows = Math.max(12, hi - lo + 1);
      const rh = h / rows;
      for (const n of clip.notes) {
        const x = n.start * pps - from;
        const w = Math.max(1, (n.end - n.start) * pps);
        if (x + w < 0 || x > sliceW) continue;
        ctx.fillRect(x, (hi - n.pitch) * rh, w, Math.max(1, rh - 0.5));
      }
    }
  }, [clip, engine, pps, from, sliceW, h, color, ready]);

  if (!sliceW) return null;
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute" style={{ left: from, top: 18, width: sliceW, height: h }} />;
}

function ClipView({ clip, track, engine, pps, viewLeft, viewWidth }: { clip: Clip; track: Track; engine: StudioEngine; pps: number; viewLeft: number; viewWidth: number }) {
  const { select, live, checkpoint, commit, selectedClip, project, sources } = useStudio();
  const selected = selectedClip === clip.id;
  const left = clip.start * pps;
  const width = Math.max(4, clip.duration * pps);
  const drag = useRef<{ mode: "move" | "l" | "r"; x: number; clip: Clip; moved: boolean } | null>(null);
  const src = clip.source ? sources[clip.source] : undefined;
  const bufDuration = clip.source ? engine.buffers.get(clip.source)?.duration : undefined;

  const onDown = (mode: "move" | "l" | "r") => (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    select(clip.id, track.id);
    drag.current = { mode, x: e.clientX, clip, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const dt = (e.clientX - d.x) / pps;
    if (!d.moved && Math.abs(e.clientX - d.x) < 3) return;
    if (!d.moved) {
      checkpoint();
      d.moved = true;
    }
    const { bpm, snap } = project;
    const c = d.clip;
    if (d.mode === "move") live(ops.moveClip(c.id, snapTime(c.start + dt, bpm, snap)));
    else if (d.mode === "l") {
      const start = Math.min(c.start + c.duration - 0.05, snapTime(c.start + dt, bpm, snap));
      const delta = Math.max(-c.offset, start - c.start);
      live(ops.trimClip(c.id, { start: c.start + delta, offset: c.offset + delta, duration: c.duration - delta }));
    } else {
      const end = snapTime(c.start + c.duration + dt, bpm, snap);
      const max = c.kind === "audio" && bufDuration ? bufDuration - c.offset : Infinity;
      live(ops.trimClip(c.id, { duration: Math.min(max, Math.max(0.05, end - c.start)) }));
    }
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    drag.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const clipMenu = [
    { label: "Split at playhead", icon: <Scissors className="h-3.5 w-3.5" />, onSelect: () => commit(ops.splitClip(clip.id, engine.position)) },
    { label: "Duplicate", icon: <Copy className="h-3.5 w-3.5" />, onSelect: () => commit(ops.duplicateClip(clip.id)) },
    ...(clip.kind === "midi" ? [{ label: "Quantize", icon: <Wand2 className="h-3.5 w-3.5" />, onSelect: () => commit(ops.quantizeClip(clip.id)) }] : []),
    "separator" as const,
    { label: "Delete", icon: <Trash2 className="h-3.5 w-3.5" />, danger: true, onSelect: () => { commit(ops.deleteClip(clip.id)); select(null); } },
  ];
  return (
    <ContextActions items={clipMenu}>
    <div
      role="button"
      tabIndex={0}
      aria-label={`${clip.name} clip, starts ${clip.start.toFixed(2)} s`}
      aria-pressed={selected}
      onPointerDown={onDown("move")}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onFocus={() => select(clip.id, track.id)}
      className={cn("absolute top-1 cursor-grab touch-none overflow-hidden rounded-[6px] border outline-none active:cursor-grabbing", selected ? "z-10" : "")}
      style={{ left, width, height: LANE - 8, borderColor: selected ? "#f6efe7" : `${track.color}99`, background: `${track.color}1f` }}
    >
      <span className="pointer-events-none absolute left-1.5 top-0.5 max-w-full truncate pr-3 text-[10.5px] font-medium" style={{ color: track.color }}>
        {clip.name}
        {src?.status === "loading" ? " · loading" : src?.status === "error" ? " · source unavailable" : ""}
      </span>
      <ClipCanvas clip={clip} engine={engine} pps={pps} viewLeft={viewLeft} viewWidth={viewWidth} left={left} color={track.color} ready={!clip.source || src?.status === "ready"} />
      <div onPointerDown={onDown("l")} onPointerMove={onMove} onPointerUp={onUp} className="absolute inset-y-0 left-0 w-2.5 cursor-ew-resize touch-none hover:bg-white/10 sm:w-1.5" aria-hidden />
      <div onPointerDown={onDown("r")} onPointerMove={onMove} onPointerUp={onUp} className="absolute inset-y-0 right-0 w-2.5 cursor-ew-resize touch-none hover:bg-white/10 sm:w-1.5" aria-hidden />
    </div>
    </ContextActions>
  );
}

export function Timeline({ engine, scrollRef, headerWidth, onSeek }: { engine: StudioEngine; scrollRef: RefObject<HTMLDivElement | null>; headerWidth: number; onSeek: (t: number) => void }) {
  const { project, zoom, commit, live, select, selectedTrack } = useStudio();
  const [view, setView] = useState({ left: 0, width: 800 });
  const playheadRef = useRef<HTMLDivElement>(null);
  const loopDrag = useRef<number | null>(null);
  const pps = zoom;
  const end = Math.max(projectEnd(project) + 8, 32);
  const contentW = end * pps;
  const beat = 60 / project.bpm;
  const bar = beat * 4;
  const grid = gridSeconds(project.bpm, project.snap);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setView({ left: Math.max(0, el.scrollLeft - headerWidth), width: el.clientWidth }));
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [scrollRef, headerWidth]);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const x = engine.position * pps;
      if (playheadRef.current) playheadRef.current.style.transform = `translateX(${x}px)`;
      const el = scrollRef.current;
      if (el && engine.playing && x > el.scrollLeft - headerWidth + el.clientWidth - headerWidth - 40) el.scrollLeft = x - 40;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engine, pps, scrollRef, headerWidth]);

  const timeAt = (e: ReactPointerEvent<HTMLDivElement>) => (e.clientX - e.currentTarget.getBoundingClientRect().left) / pps;

  const bars: number[] = [];
  const step = pps * bar < 40 ? 4 : pps * bar < 80 ? 2 : 1;
  for (let b = 0; b * bar < end; b += step) bars.push(b);

  return (
    <div className="relative" style={{ width: contentW + headerWidth }}>
      {/* ruler */}
      <div className="sticky top-0 z-20 flex border-b border-line-dark bg-ink-950" style={{ height: RULER }}>
        <div className="sticky left-0 z-30 shrink-0 border-r border-line-dark bg-ink-950" style={{ width: headerWidth }} />
        <div
          className="relative flex-1 cursor-text touch-none"
          role="slider"
          tabIndex={0}
          aria-label="Timeline position — click to seek, Shift+drag to set loop"
          aria-valuemin={0}
          aria-valuemax={Math.round(end)}
          aria-valuenow={0}
          onPointerDown={(e) => {
            const t = snapTime(timeAt(e), project.bpm, project.snap);
            if (e.shiftKey) {
              loopDrag.current = t;
              commit((p) => ({ ...p, loop: { on: true, start: t, end: t + bar } }));
              e.currentTarget.setPointerCapture(e.pointerId);
            } else onSeek(Math.max(0, timeAt(e)));
          }}
          onPointerMove={(e) => {
            if (loopDrag.current === null) return;
            const t = snapTime(timeAt(e), project.bpm, project.snap);
            const a = loopDrag.current;
            live((p) => ({ ...p, loop: { on: true, start: Math.min(a, t), end: Math.max(a, t, Math.min(a, t) + beat) } }));
          }}
          onPointerUp={() => (loopDrag.current = null)}
        >
          {project.loop.on ? <div aria-hidden className="absolute inset-y-0 bg-ember-400/20" style={{ left: project.loop.start * pps, width: (project.loop.end - project.loop.start) * pps, boxShadow: "inset 1px 0 0 #e0603f, inset -1px 0 0 #e0603f" }} /> : null}
          {bars.map((b) => (
            <div key={b} aria-hidden className="tnum absolute top-0 h-full border-l border-line-dark-strong pl-1 font-mono text-[10px] leading-[28px] text-cream-100/45" style={{ left: b * bar * pps }}>
              {b + 1}
            </div>
          ))}
        </div>
      </div>

      {/* lanes */}
      <div className="relative">
        {project.tracks.map((t) => (
          <div key={t.id} className="flex border-b border-line-dark" style={{ height: LANE }}>
            <div
              className={cn("sticky left-0 z-10 flex shrink-0 flex-col justify-center gap-1 border-r border-line-dark bg-ink-950 px-2", selectedTrack === t.id && "bg-ink-900")}
              style={{ width: headerWidth }}
              onPointerDown={() => select(null, t.id)}
            >
              <span className="flex min-w-0 items-center gap-1.5 text-[12px]">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: t.color }} />
                {t.kind === "midi" ? <Music2 className="h-3 w-3 shrink-0 text-cream-100/40" /> : <Waves className="h-3 w-3 shrink-0 text-cream-100/40" />}
                <span className="truncate capitalize">{t.name}</span>
              </span>
              <span className="flex gap-1">
                <button type="button" aria-pressed={t.mute} aria-label={`Mute ${t.name}`} onClick={() => commit(ops.updateTrack(t.id, { mute: !t.mute }))} className={cn("h-6 min-w-6 rounded-[5px] border px-1 text-[10px] font-semibold", t.mute ? "border-amber-400/60 bg-amber-400/15 text-amber-200" : "border-line-dark-strong text-cream-100/55")}>
                  M
                </button>
                <button type="button" aria-pressed={t.solo} aria-label={`Solo ${t.name}`} onClick={() => commit(ops.updateTrack(t.id, { solo: !t.solo }))} className={cn("h-6 min-w-6 rounded-[5px] border px-1 text-[10px] font-semibold", t.solo ? "border-emerald-400/60 bg-emerald-400/15 text-emerald-200" : "border-line-dark-strong text-cream-100/55")}>
                  S
                </button>
              </span>
            </div>
            <div
              className="relative flex-1"
              onPointerDown={(e) => {
                select(null, t.id);
                onSeek(Math.max(0, timeAt(e)));
              }}
              style={{
                backgroundImage: grid && grid * pps >= 6 ? `repeating-linear-gradient(to right, rgb(255 255 255 / 0.035) 0 1px, transparent 1px ${grid * pps}px)` : undefined,
              }}
            >
              {t.clips.map((c) => (
                <ClipView key={c.id} clip={c} track={t} engine={engine} pps={pps} viewLeft={view.left} viewWidth={view.width} />
              ))}
            </div>
          </div>
        ))}
        <div ref={playheadRef} aria-hidden className="pointer-events-none absolute top-0 z-20 h-full w-px bg-cream-100" style={{ left: headerWidth }} />
      </div>
    </div>
  );
}

export const TIMELINE = { LANE, RULER };

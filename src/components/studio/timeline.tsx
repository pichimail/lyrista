"use client";

import { MoreHorizontal, Music2, Waves } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { PEAK_BLOCK } from "@/lib/audio";
import { cn } from "@/lib/shared";
import { ContextActions, Menu, type MenuAction } from "../kit";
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
      const span = clip.duration;
      for (let x = 0; x < sliceW; x++) {
        const local = (from + x) / pps;
        const t0 = clip.offset + (clip.reverse ? Math.max(0, span - local - 1 / pps) : local);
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

function Fade({ width, side }: { width: number; side: "in" | "out" }) {
  if (width < 2) return null;
  return (
    <svg aria-hidden viewBox="0 0 10 10" preserveAspectRatio="none" className={cn("pointer-events-none absolute top-0 h-full text-cream-100/70", side === "in" ? "left-0" : "right-0")} style={{ width }}>
      <path d={side === "in" ? "M0 0 L0 10 L10 0 Z" : "M10 0 L10 10 L0 0 Z"} fill="rgb(0 0 0 / 0.4)" />
      <path d={side === "in" ? "M0 10 L10 0" : "M0 0 L10 10"} stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke" fill="none" />
    </svg>
  );
}

function ClipView({ clip, track, top, engine, pps, viewLeft, viewWidth, lanesRef }: { clip: Clip; track: Track; top: number; engine: StudioEngine; pps: number; viewLeft: number; viewWidth: number; lanesRef: RefObject<HTMLDivElement | null> }) {
  const { select, live, commit, checkpoint, selectedClip, project, sources } = useStudio();
  const selected = selectedClip === clip.id;
  const left = clip.start * pps;
  const width = Math.max(4, clip.duration * pps);
  const drag = useRef<{ mode: "move" | "l" | "r"; x: number; clip: Clip; moved: boolean } | null>(null);
  const src = clip.source ? sources[clip.source] : undefined;
  const buffer = clip.source ? engine.buffers.get(clip.source) : undefined;
  const missing = clip.kind === "audio" && !buffer && src?.status !== "loading";

  const onDown = (mode: "move" | "l" | "r") => (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    select(clip.id, track.id);
    if (e.button !== 0) return;
    drag.current = { mode, x: e.clientX, clip, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const dt = (e.clientX - d.x) / pps;
    if (!d.moved && Math.abs(e.clientX - d.x) < 3 && d.mode !== "move") return;
    const { bpm, snap } = project;
    const c = d.clip;
    if (d.mode === "move") {
      const rect = lanesRef.current?.getBoundingClientRect();
      const row = rect ? Math.max(0, Math.min(project.tracks.length - 1, Math.floor((e.clientY - rect.top) / LANE))) : -1;
      const target = project.tracks[row] ?? track;
      if (!d.moved && Math.abs(e.clientX - d.x) < 3 && target.id === track.id) return;
      if (!d.moved) checkpoint();
      d.moved = true;
      live(ops.placeClip(c.id, target.id, snapTime(c.start + dt, bpm, snap)));
      return;
    }
    if (!d.moved) checkpoint();
    d.moved = true;
    if (d.mode === "l") {
      const start = Math.min(c.start + c.duration - 0.05, snapTime(c.start + dt, bpm, snap));
      const delta = Math.max(-c.offset, start - c.start);
      live(ops.trimClip(c.id, { start: c.start + delta, offset: c.offset + delta, duration: c.duration - delta }));
    } else {
      const end = snapTime(c.start + c.duration + dt, bpm, snap);
      const max = c.kind === "audio" && buffer ? buffer.duration - c.offset : Infinity;
      live(ops.trimClip(c.id, { duration: Math.min(max, Math.max(0.05, end - c.start)) }));
    }
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    drag.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const items: MenuAction[] = [
    { label: "Split", shortcut: "S", onSelect: () => commit(ops.splitClip(clip.id, engine.position)) },
    { label: "Duplicate", shortcut: "Ctrl D", onSelect: () => commit(ops.duplicateClip(clip.id)) },
    clip.kind === "audio" ? { label: clip.reverse ? "Unreverse" : "Reverse", onSelect: () => commit(ops.updateClip(clip.id, { reverse: !clip.reverse })) } : { label: "Quantize", shortcut: "Q", onSelect: () => commit(ops.quantizeClip(clip.id)) },
    { label: "Loop clip", onSelect: () => commit((p) => ({ ...p, loop: { on: true, start: clip.start, end: clip.start + clip.duration } })) },
    "separator",
    {
      label: "Delete",
      danger: true,
      shortcut: "Del",
      onSelect: () => {
        commit(ops.deleteClip(clip.id));
        select(null);
      },
    },
  ];

  return (
    <ContextActions items={items}>
      <div
        role="button"
        tabIndex={0}
        aria-label={`${clip.name} clip on ${track.name}, starts ${clip.start.toFixed(2)} s`}
        aria-pressed={selected}
        onPointerDown={onDown("move")}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onFocus={() => select(clip.id, track.id)}
        className={cn("absolute cursor-grab touch-none overflow-hidden rounded-[6px] border outline-none active:cursor-grabbing", selected && "z-[1]")}
        style={{ left, top: top + 4, width, height: LANE - 8, borderColor: selected ? "#f6efe7" : `${track.color}99`, background: `${track.color}1f` }}
      >
        <span className="pointer-events-none absolute left-1.5 top-0.5 z-[1] max-w-full truncate pr-3 text-[10.5px] font-medium" style={{ color: track.color }}>
          {clip.name}
          {clip.reverse ? " · rev" : ""}
          {clip.gain ? ` · ${clip.gain > 0 ? "+" : ""}${clip.gain} dB` : ""}
          {src?.status === "loading" ? " · loading" : src?.status === "error" ? " · source unavailable" : missing ? " · file not loaded" : ""}
        </span>
        <ClipCanvas clip={clip} engine={engine} pps={pps} viewLeft={viewLeft} viewWidth={viewWidth} left={left} color={track.color} ready={Boolean(buffer)} />
        {clip.kind === "audio" ? (
          <>
            <Fade side="in" width={clip.fadeIn * pps} />
            <Fade side="out" width={clip.fadeOut * pps} />
          </>
        ) : null}
        <div onPointerDown={onDown("l")} onPointerMove={onMove} onPointerUp={onUp} className="absolute inset-y-0 left-0 w-2.5 cursor-ew-resize touch-none hover:bg-white/10 sm:w-1.5" aria-hidden />
        <div onPointerDown={onDown("r")} onPointerMove={onMove} onPointerUp={onUp} className="absolute inset-y-0 right-0 w-2.5 cursor-ew-resize touch-none hover:bg-white/10 sm:w-1.5" aria-hidden />
      </div>
    </ContextActions>
  );
}

const lane = (on: boolean, tone: "amber" | "emerald") =>
  cn("h-6 min-w-6 rounded-[5px] border px-1 text-[10px] font-semibold", on ? (tone === "amber" ? "border-amber-400/60 bg-amber-400/15 text-amber-200" : "border-emerald-400/60 bg-emerald-400/15 text-emerald-200") : "border-line-dark-strong text-cream-100/55");

export function Timeline({ engine, scrollRef, headerWidth, onSeek }: { engine: StudioEngine; scrollRef: RefObject<HTMLDivElement | null>; headerWidth: number; onSeek: (t: number) => void }) {
  const { project, zoom, commit, live, select, selectedTrack } = useStudio();
  const [view, setView] = useState({ left: 0, width: 800 });
  const playheadRef = useRef<HTMLDivElement>(null);
  const lanesRef = useRef<HTMLDivElement>(null);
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
      if (el && engine.playing && x > el.scrollLeft + el.clientWidth - headerWidth - 40) el.scrollLeft = x - 40;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engine, pps, scrollRef, headerWidth]);

  const timeAt = (e: ReactPointerEvent<HTMLDivElement>) => (e.clientX - e.currentTarget.getBoundingClientRect().left) / pps;

  const bars: number[] = [];
  const step = pps * bar < 40 ? 4 : pps * bar < 80 ? 2 : 1;
  for (let b = 0; b * bar < end; b += step) bars.push(b);

  const trackMenu = (t: Track, i: number): MenuAction[] => [
    { label: "Duplicate", onSelect: () => commit(ops.duplicateTrack(t.id)) },
    { label: "Move up", disabled: i === 0, onSelect: () => commit(ops.moveTrack(t.id, -1)) },
    { label: "Move down", disabled: i === project.tracks.length - 1, onSelect: () => commit(ops.moveTrack(t.id, 1)) },
    "separator",
    { label: "Remove", danger: true, onSelect: () => commit(ops.removeTrack(t.id)) },
  ];

  return (
    <div className="relative" style={{ width: contentW + headerWidth }}>
      <div className="sticky top-0 z-20 flex border-b border-line-dark bg-ink-950" style={{ height: RULER }}>
        <div className="sticky left-0 z-30 shrink-0 border-r border-line-dark bg-ink-950" style={{ width: headerWidth }} />
        <div
          className="relative flex-1 cursor-text touch-none"
          title="Click to seek · Shift+drag to loop"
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
          {project.loop.end > project.loop.start ? (
            <div aria-hidden className={cn("absolute inset-y-0", project.loop.on ? "bg-ember-400/20 shadow-[inset_1px_0_0_#e0603f,inset_-1px_0_0_#e0603f]" : "bg-white/[0.04]")} style={{ left: project.loop.start * pps, width: (project.loop.end - project.loop.start) * pps }} />
          ) : null}
          {bars.map((b) => (
            <div key={b} aria-hidden className="tnum absolute top-0 h-full border-l border-line-dark-strong pl-1 font-mono text-[10px] leading-[28px] text-cream-100/45" style={{ left: b * bar * pps }}>
              {b + 1}
            </div>
          ))}
          {project.markers.map((m, i) => (
            <button
              key={m.id}
              type="button"
              aria-label={`Marker ${i + 1} — double-click to remove`}
              onPointerDown={(e) => {
                e.stopPropagation();
                onSeek(m.time);
              }}
              onDoubleClick={() => commit(ops.removeMarker(m.id))}
              className="absolute top-0 z-10 h-full w-3 -translate-x-1/2"
              style={{ left: m.time * pps }}
            >
              <span className="mx-auto block h-full w-px bg-track-vocals" />
              <span className="absolute left-1/2 top-0 h-2 w-2 -translate-x-1/2 bg-track-vocals" />
            </button>
          ))}
        </div>
      </div>

      <div ref={lanesRef} className="relative">
        {project.tracks.map((t, i) => (
          <div key={t.id} className="flex border-b border-line-dark" style={{ height: LANE }}>
            <div
              className={cn("track-strip sticky left-0 z-10 flex shrink-0 flex-col justify-center gap-1 border-r border-line-dark bg-ink-900 pl-3 pr-2", selectedTrack === t.id && "bg-ink-700")}
              style={{ width: headerWidth, ["--track" as string]: t.color }}
              onPointerDown={() => select(null, t.id)}
            >
              <span className="flex min-w-0 items-center gap-1.5 font-mono text-[12px]">
                <span className="tnum w-4 shrink-0 text-[10px] text-cream-100/40">{String(i + 1).padStart(2, "0")}</span>
                {t.kind === "midi" ? <Music2 className="h-3 w-3 shrink-0" style={{ color: t.color }} /> : <Waves className="h-3 w-3 shrink-0" style={{ color: t.color }} />}
                <span className="truncate capitalize" style={{ color: t.color }}>
                  {t.name}
                </span>
              </span>
              <span className="flex items-center gap-1">
                <button type="button" aria-pressed={t.mute} aria-label={`Mute ${t.name}`} onClick={() => commit(ops.updateTrack(t.id, { mute: !t.mute }))} className={lane(t.mute, "amber")}>
                  M
                </button>
                <button type="button" aria-pressed={t.solo} aria-label={`Solo ${t.name}`} onClick={() => commit(ops.updateTrack(t.id, { solo: !t.solo }))} className={lane(t.solo, "emerald")}>
                  S
                </button>
                <Menu
                  align="start"
                  items={trackMenu(t, i)}
                  trigger={
                    <button type="button" aria-label={`${t.name} track actions`} className="grid h-6 w-6 place-items-center rounded-md text-cream-100/45 hover:bg-white/[0.06] hover:text-cream-50">
                      <MoreHorizontal className="h-3.5 w-3.5" />
                    </button>
                  }
                />
              </span>
            </div>
            <div
              className="relative flex-1"
              onPointerDown={(e) => {
                select(null, t.id);
                onSeek(Math.max(0, timeAt(e)));
              }}
              style={{ backgroundImage: grid && grid * pps >= 6 ? `repeating-linear-gradient(to right, rgb(255 255 255 / 0.035) 0 1px, transparent 1px ${grid * pps}px)` : undefined }}
            />
          </div>
        ))}
        {/* One layer for every clip, so a clip keeps its identity (and pointer capture) while dragged across tracks. */}
        <div className="absolute top-0 h-0" style={{ left: headerWidth }}>
          {project.tracks.flatMap((t, i) => t.clips.map((c) => <ClipView key={c.id} clip={c} track={t} top={i * LANE} engine={engine} pps={pps} viewLeft={view.left} viewWidth={view.width} lanesRef={lanesRef} />))}
        </div>
        <div ref={playheadRef} aria-hidden className="pointer-events-none absolute top-0 z-20 h-full w-px bg-cream-100" style={{ left: headerWidth }} />
      </div>
    </div>
  );
}

export const TIMELINE = { LANE, RULER };

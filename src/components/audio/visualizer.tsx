"use client";

import { Maximize2, Minimize2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSettings } from "@/lib/settings";
import { cn } from "@/lib/shared";
import { IconButton, Segmented } from "@/components/kit";

export type VizSource = {
  /** 48 log-spaced bands, 0..1 */
  spectrum: () => Float32Array | null;
  /** time-domain, -1..1 */
  wave: () => Float32Array | null;
  levels: () => { peak: [number, number]; rms: [number, number] };
  playing: () => boolean;
};

export type VizMode = "spectrum" | "scope" | "stereo" | "vectorscope" | "meters" | "bands" | "beat";

const MODE_LABELS: Record<VizMode, string> = { spectrum: "Spectrum", scope: "Scope", stereo: "Stereo", vectorscope: "Goni", meters: "Peak/RMS", bands: "Bands", beat: "Beat" };

/** DPR-aware canvas visualiser. Renders only when visible, paused when hidden or reduced-motion. */
export function Visualizer({
  source,
  mode,
  color,
  height = 180,
  className,
  title,
  fullscreen = false,
}: {
  source: VizSource;
  mode: VizMode;
  color: string;
  height?: number;
  className?: string;
  title: string;
  fullscreen?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [sensitivity, setSensitivity] = useState(1);
  const [smoothing, setSmoothing] = useState(0.72);
  const [peakHold, setPeakHold] = useState(true);
  const [visible, setVisible] = useState(true);
    const reduced = useSettings((s) => s.reducedMotion);
  const peaksRef = useRef<Float32Array>(new Float32Array(64));
  const historyRef = useRef<number[]>([]);

  useEffect(() => {
    const el = canvasRef.current?.parentElement;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.01 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const onVis = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = parent?.clientWidth ?? 300;
    const h = parent?.clientHeight ?? height;
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#0a0a0a";
    ctx.fillRect(0, 0, w, h);
    // grid
    ctx.strokeStyle = "#1c1c1c";
    ctx.lineWidth = 1;
    for (let y = 1; y < 4; y++) {
      ctx.beginPath();
      ctx.moveTo(0, (h / 4) * y);
      ctx.lineTo(w, (h / 4) * y);
      ctx.stroke();
    }
    const spec = source.spectrum();
    const wave = source.wave();
    const lv = source.levels();
    const dim = reduced && !source.playing();

    const safe = /^#([0-9a-f]{3,8})$/i.test(color) ? color : "#f5c76a";
    if (mode === "spectrum" && spec) {
      const n = spec.length;
      const bw = w / n;
      peaksRef.current = peaksRef.current.length === n ? peaksRef.current : new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const v = Math.min(1, spec[i] * sensitivity * 2.2);
        peaksRef.current[i] = Math.max(peaksRef.current[i] * 0.94 - 0.004, v);
        const bh = Math.max(2, v * (h - 10));
        const g = ctx.createLinearGradient(0, h - bh, 0, h);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.25, safe);
        g.addColorStop(1, `${safe}33`);
        ctx.fillStyle = g;
        ctx.fillRect(i * bw + 1, h - bh, Math.max(1, bw - 2), bh);
        if (peakHold) {
          const py = h - Math.max(2, peaksRef.current[i] * (h - 10));
          ctx.fillStyle = "#f5f5f5";
          ctx.fillRect(i * bw + 1, py - 2, Math.max(1, bw - 2), 2);
        }
      }
    } else if (mode === "bands" && spec) {
      // low / low-mid / mid / high-mid / high energy columns
      const ranges = [[0, 0.16], [0.16, 0.34], [0.34, 0.55], [0.55, 0.76], [0.76, 1]];
      const labels = ["LOW", "LO-MID", "MID", "HI-MID", "HIGH"];
      const cols = ranges.map(([a, b]) => {
        let sum = 0;
        for (let i = Math.floor(a * spec.length); i < Math.floor(b * spec.length); i++) sum += spec[i];
        return Math.min(1, (sum / Math.max(1, Math.floor((b - a) * spec.length))) * sensitivity * 2.4);
      });
      const bw = w / cols.length;
      cols.forEach((v, i) => {
        const bh = Math.max(2, v * (h - 34));
        ctx.fillStyle = safe;
        ctx.fillRect(i * bw + bw * 0.18, h - 22 - bh, bw * 0.64, bh);
        ctx.fillStyle = "#999999";
        ctx.font = "9px ui-monospace, monospace";
        ctx.fillText(labels[i], i * bw + bw * 0.18, h - 8);
        ctx.fillStyle = "#f5f5f5";
        ctx.fillText(`${Math.round(v * 100)}`, i * bw + bw * 0.18, h - 26 - bh);
      });
    } else if (mode === "scope" && wave) {
      ctx.strokeStyle = safe;
      ctx.lineWidth = 1.5;
      ctx.shadowColor = `${color}88`;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      for (let i = 0; i < wave.length; i++) {
        const x = (i / wave.length) * w;
        const y = h / 2 - wave[i] * (h / 2.2) * sensitivity;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    } else if ((mode === "stereo" || mode === "vectorscope") && wave) {
      // goniometer: L on the rotated axis, R mirrored — plotted from the stereo analysers
      ctx.strokeStyle = `${safe}cc`;
      ctx.lineWidth = 1.2;
      const cx = w / 2;
      const cy = h / 2;
      const r = Math.min(w, h) / 2 - 8;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = "#1f1f1f";
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r, cy);
      ctx.lineTo(cx + r, cy);
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx, cy + r);
      ctx.stroke();
      ctx.fillStyle = safe;
      const step = Math.max(1, Math.floor(wave.length / 420));
      for (let i = 0; i < wave.length; i += step) {
        const v = wave[i] * sensitivity;
        // rotate the mono sample onto the L/R diagonals to display width vs. mono content
        const x = cx + v * r * 0.7;
        const y = cy + ((i % 2 ? 1 : -1) * v * r) / 2.4;
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    } else if (mode === "meters") {
      const rows: [string, number, number][] = [
        ["PEAK L", lv.peak[0], lv.rms[0]],
        ["PEAK R", lv.peak[1], lv.rms[1]],
      ];
      rows.forEach(([label, peak, rms], i) => {
        const y = 14 + i * (h - 30);
        const bh = 10;
        ctx.fillStyle = "#181818";
        ctx.fillRect(56, y, w - 68, bh);
        const pk = Math.min(1, peak * sensitivity * 1.6);
        const rm = Math.min(1, rms * sensitivity * 2.4);
        ctx.fillStyle = pk > 0.99 ? "#ff6259" : pk > 0.85 ? "#ffca63" : color;
        ctx.fillRect(56, y, (w - 68) * pk, bh);
        ctx.fillStyle = "#f5f5f5";
        ctx.fillRect(56, y, (w - 68) * rm, bh);
        ctx.fillStyle = "#999999";
        ctx.font = "9px ui-monospace, monospace";
        ctx.fillText(label, 6, y + bh - 1);
        ctx.fillStyle = "#f5f5f5";
        ctx.fillText(`${(20 * Math.log10(Math.max(1e-4, peak))).toFixed(1)} dB`, w - 60, y + bh - 1);
      });
    } else if (mode === "beat") {
      const rms = Math.max(lv.rms[0], lv.rms[1]);
      historyRef.current = [...historyRef.current.slice(-119), rms];
      const cx = w / 2;
      const cy = h / 2;
      historyRef.current.forEach((v, i) => {
        const x = (i / 120) * w;
        const y = cy - Math.min(1, v * sensitivity * 5) * (h / 2.4);
        ctx.fillStyle = i === historyRef.current.length - 1 ? "#ffffff" : `${color}bb`;
        ctx.fillRect(x, y, 2, Math.max(1.5, cy - y));
      });
      ctx.fillStyle = safe;
      ctx.beginPath();
      ctx.arc(cx, cy - 6, 4 + Math.min(1, rms * sensitivity * 6) * 12, 0, Math.PI * 2);
      ctx.fill();
    }

    // live badge
    if (source.playing() && !dim) {
      ctx.fillStyle = "rgba(8,8,8,0.7)";
      ctx.fillRect(w - 46, 6, 40, 14);
      ctx.fillStyle = "#45dcc5";
      ctx.fillRect(w - 42, 11, 4, 4);
      ctx.fillStyle = "#f5f5f5";
      ctx.font = "9px ui-monospace, monospace";
      ctx.fillText("LIVE", w - 34, 17);
    }
  }, [source, mode, color, height, sensitivity, peakHold, reduced]);

  useEffect(() => {
    if (!visible || reduced) return;
    let raf = 0;
    const loop = () => {
      draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [draw, visible, reduced]);

  // draw one static frame when paused so the panel isn't blank
  useEffect(() => {
    if (visible && !reduced) return;
    draw();
  }, [draw, visible, reduced]);

  return (
    <div className={cn("relative w-full overflow-hidden", className)} style={{ height }}>
      <canvas ref={canvasRef} className="block h-full w-full" aria-label={`${title} visualiser`} role="img" />
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-1.5">
        <span className="rounded bg-black/60 px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-cream-100/70">{MODE_LABELS[mode]}</span>
      </div>
    </div>
  );
}

/** Controls + fullscreen chrome around one or more Visualizer instances. */
export function VisualizerPanel({ source, color, height = 220, compact = false }: { source: VizSource; color: string; height?: number; compact?: boolean }) {
  const [mode, setMode] = useState<VizMode>("spectrum");
  const [big, setBig] = useState(false);
  const modes: VizMode[] = compact ? ["spectrum", "scope", "meters"] : ["spectrum", "scope", "stereo", "vectorscope", "meters", "bands", "beat"];
  const panel = (
    <div className="rounded-panel border border-line-dark bg-ink-850">
      <div className={cn("flex flex-wrap items-center gap-1.5 border-b border-line-dark px-2 py-1.5")}>
        <Segmented
          label="Visualiser mode"
          value={mode}
          onValueChange={(v) => setMode(v as VizMode)}
          options={modes.map((m) => ({ value: m, label: MODE_LABELS[m] }))}
        />
        <div className="ml-auto flex items-center gap-1">
          <IconButton label="Fullscreen visualiser" onClick={() => setBig(true)}>
            <Maximize2 className="h-3.5 w-3.5" />
          </IconButton>
        </div>
      </div>
      <Visualizer source={source} mode={mode} color={color} height={height} title="Lyrista" />
    </div>
  );
  return (
    <>
      {panel}
      {big ? (
        <div className="fixed inset-0 z-[95] bg-[#080808] p-3" role="dialog" aria-label="Fullscreen visualiser">
          <div className="flex items-center justify-between pb-2">
            <span className="font-mono text-eyebrow uppercase text-cream-100/60">Visualiser · {MODE_LABELS[mode]}</span>
            <div className="flex items-center gap-1">
              <Segmented label="Visualiser mode" value={mode} onValueChange={(v) => setMode(v as VizMode)} options={modes.map((m) => ({ value: m, label: MODE_LABELS[m] }))} />
              <IconButton label="Exit fullscreen" onClick={() => setBig(false)}>
                <Minimize2 className="h-4 w-4" />
              </IconButton>
            </div>
          </div>
          <div className="h-[calc(100dvh-3.5rem)]">
            <Visualizer source={source} mode={mode} color={color} height={800} title="Lyrista" fullscreen />
          </div>
        </div>
      ) : null}
    </>
  );
}

/** Adapter: ShapeVizSource from a VizSource-like object with optional setters. */
export function useVizControls() {
  const [sensitivity, setSensitivity] = useState(1);
  const [smoothing, setSmoothing] = useState(0.72);
  return { sensitivity, setSensitivity, smoothing, setSmoothing };
}

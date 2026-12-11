"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/shared";

/**
 * wavesurfer.js bound to an existing <audio>, drawn from precomputed peaks (no decode, DPR-aware).
 * OLED style: solid instrument colour for progress, the same hue at low alpha for the body,
 * a flat baseline and no padding — high contrast on #0a0a0a.
 */
export function Waveform({
  media,
  peaks,
  duration,
  color,
  height = 46,
  onSeek,
  className,
  label,
  fill = true,
}: {
  media: HTMLAudioElement | null;
  peaks: number[] | null;
  duration: number;
  color: string;
  height?: number;
  onSeek?: (time: number) => void;
  className?: string;
  label: string;
  fill?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const seekRef = useRef(onSeek);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    seekRef.current = onSeek;
  });

  useEffect(() => {
    const container = ref.current;
    if (!container || !media || !peaks?.length || !duration) return;
    let destroyed = false;
    let ws: { destroy: () => void } | null = null;
    void import("wavesurfer.js").then(({ default: WaveSurfer }) => {
      if (destroyed) return;
      const instance = WaveSurfer.create({
        container,
        media,
        peaks: [peaks],
        duration,
        height,
        waveColor: `${color}47`, // body: instrument hue at ~28% — visible, still OLED-dark
        progressColor: color, // played: full saturation
        cursorColor: "#f5f5f5",
        cursorWidth: 1,
        barWidth: 2,
        barGap: 1,
        barRadius: 0,
        // responsive: thin bars on narrow containers so shape stays readable
        normalize: true,
        interact: true,
        dragToSeek: true,
        hideScrollbar: true,
        fillParent: fill,
      });
      instance.on("ready", () => setReady(true));
      instance.on("interaction", (t: number) => seekRef.current?.(t));
      ws = instance;
    });
    return () => {
      destroyed = true;
      ws?.destroy();
    };
  }, [media, peaks, duration, color, height, fill]);

  return (
    <div className={cn("wave-shell overflow-hidden", className)} style={{ minHeight: height }}>
      <div ref={ref} role="img" aria-label={`${label} waveform`} className={cn("w-full transition-opacity duration-200", ready ? "opacity-100" : "opacity-40")} />
    </div>
  );
}

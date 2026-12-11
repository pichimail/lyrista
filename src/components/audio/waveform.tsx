"use client";

import { useEffect, useRef } from "react";

/** wavesurfer.js bound to an existing <audio>, drawn from precomputed peaks (no decode, DPR-aware). */
export function Waveform({
  media,
  peaks,
  duration,
  color,
  height = 40,
  onSeek,
  className,
  label,
}: {
  media: HTMLAudioElement | null;
  peaks: number[] | null;
  duration: number;
  color: string;
  height?: number;
  onSeek?: (time: number) => void;
  className?: string;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const seekRef = useRef(onSeek);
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
        waveColor: `${color}5c`,
        progressColor: color,
        cursorColor: "#f6efe7",
        cursorWidth: 1,
        barWidth: 2,
        barGap: 1,
        barRadius: 1,
        normalize: true,
        interact: true,
        dragToSeek: true,
        hideScrollbar: true,
      });
      instance.on("interaction", (t: number) => seekRef.current?.(t));
      ws = instance;
    });
    return () => {
      destroyed = true;
      ws?.destroy();
    };
  }, [media, peaks, duration, color, height]);

  return <div ref={ref} role="img" aria-label={`${label} waveform`} className={className} style={{ minHeight: height }} />;
}

"use client";

import { Languages, Loader2, Volume2 } from "lucide-react";
import { useState } from "react";
import { useWorkspace } from "@/components/workspace/store";
import { ShimmerText } from "@/components/shimmer-text";
import { transcribeLyrics, type LyricsResult } from "@/lib/worker-client";
import { cn } from "@/lib/shared";

/** Real STT alignment (faster-whisper on the worker) with word-level karaoke and browser TTS pronunciation. */
export function LyricsPanel({ jobId }: { jobId: string }) {
  const time = useWorkspace((s) => s.time);
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [lyrics, setLyrics] = useState<LyricsResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setState("loading");
    setError(null);
    try {
      setLyrics(await transcribeLyrics(jobId));
      setState("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Transcription failed");
      setState("error");
    }
  };

  const pronounce = (text: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.92;
    window.speechSynthesis.speak(u);
  };

  if (state === "idle") {
    return (
      <div className="grid h-full content-start gap-3 p-4">
        <p className="text-[12.5px] leading-relaxed text-cream-100/55">
          Align vocals to timestamps with faster-whisper on your worker. Word timing drives the highlight; the speaker reads each line aloud.
        </p>
        <button type="button" onClick={run} className="btn btn-sm btn-cream justify-self-start">
          <Languages className="h-3.5 w-3.5" /> Transcribe &amp; align lyrics
        </button>
      </div>
    );
  }
  if (state === "loading") {
    return (
      <div className="grid h-full place-items-center p-6 text-center">
        <p className="flex items-center gap-2 text-[13px]">
          <Loader2 className="h-4 w-4 animate-spin" />
          <ShimmerText>Listening · aligning words</ShimmerText>
        </p>
      </div>
    );
  }
  if (state === "error" || !lyrics) {
    return (
      <div className="grid content-start gap-3 p-4">
        <p role="alert" className="border-l border-[#f07272] pl-3 text-[12.5px] text-[#f3a4a4]">
          {error ?? "No lyrics returned."}
        </p>
        <button type="button" onClick={run} className="btn btn-sm btn-outline justify-self-start">
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="thin-scroll h-full overflow-y-auto p-4">
      <p className="tnum mb-3 font-mono text-[10.5px] uppercase tracking-[0.14em] text-cream-100/40">
        STT · {lyrics.language} · {lyrics.segments.length} lines
      </p>
      <ol className="space-y-4">
        {lyrics.segments.map((seg, i) => {
          const active = time >= seg.start && time <= seg.end + 0.4;
          return (
            <li key={i} className={cn("rounded-lg p-2 transition-colors", active ? "bg-white/[0.05]" : "opacity-70")}>
              <p className="flex flex-wrap items-baseline gap-x-1.5 font-serif text-[1.25rem] leading-snug">
                {seg.words?.length
                  ? seg.words.map((w, j) => (
                      <span key={j} className={cn("rounded px-0.5 transition-colors", time >= w.start && time < w.end ? "bg-ember-500/25 text-cream-50" : "")}>
                        {w.w}
                      </span>
                    ))
                  : seg.text}
              </p>
              <div className="mt-1.5 flex items-center gap-3">
                <span className="tnum font-mono text-[10px] text-cream-100/35">{seg.start.toFixed(1)}s</span>
                <button type="button" onClick={() => pronounce(seg.text)} aria-label="Pronounce line" className="inline-flex items-center gap-1 text-[11px] text-cream-100/50 transition-colors hover:text-cream-100">
                  <Volume2 className="h-3 w-3" /> Pronounce
                </button>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

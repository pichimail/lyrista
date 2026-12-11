"use client";

import { useState } from "react";
import { MODELS } from "@/lib/marketing";
import { cn } from "@/lib/shared";

/** Interactive model comparison. Times are measured; the 6-stem model is marked as not measured. */
export function ModelMatrix({ clip = 30, cpu = "4 vCPU" }: { clip?: number; cpu?: string }) {
  const [id, setId] = useState<string>(MODELS[1].id);
  const model = MODELS.find((m) => m.id === id) ?? MODELS[1];
  const max = Math.max(...MODELS.map((m) => m.seconds ?? 0));

  return (
    <div className="grid gap-8 border-t border-line pt-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)] lg:gap-16">
      <div role="radiogroup" aria-label="Model" className="border-t border-line">
        {MODELS.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={id === m.id}
            onClick={() => setId(m.id)}
            className={cn("flex w-full items-baseline justify-between gap-4 border-b border-line py-4 text-left transition-colors", id === m.id ? "text-ink-900" : "text-ink-500 hover:text-ink-900")}
          >
            <span className="font-serif text-[1.6rem] leading-none">{m.id}</span>
            <span className="tnum font-mono text-[11px] uppercase tracking-[0.12em]">
              {m.stems.length} stems · bag {m.bag}
            </span>
          </button>
        ))}
      </div>
      <div>
        <p className="tnum font-serif text-[clamp(3rem,7vw,5.5rem)] leading-none">{model.seconds ? `${model.seconds.toFixed(1)} s` : "—"}</p>
        <p className="mt-2 text-[13.5px] text-ink-600">
          Separation for {clip} s of audio · {cpu} · no GPU
        </p>
        <div aria-hidden className="mt-6 h-px w-full bg-line">
          <div className="h-px bg-ink-900 transition-[width] duration-500 ease-out-quint" style={{ width: model.seconds ? `${(model.seconds / max) * 100}%` : "0%" }} />
        </div>
        <ul className="mt-6 flex flex-wrap gap-1.5" aria-label="Stems">
          {model.stems.map((s) => (
            <li key={s} className="rounded-full px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.1em] text-ink-700 shadow-[inset_0_0_0_1px_var(--color-line-strong)]">
              {s}
            </li>
          ))}
        </ul>
        <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-500">{model.measured ? "Measured in this repo" : "Not measured here"}</p>
      </div>
    </div>
  );
}

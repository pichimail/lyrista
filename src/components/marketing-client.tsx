"use client";

import { useState } from "react";
import { colorFor } from "@/lib/audio";
import { BENCH_MACHINE, MODEL_FACTS, TOUR } from "@/lib/product";
import { cn } from "@/lib/shared";
import { CopyButton } from "./copy-button";

function Pills<T extends string>({ value, onChange, options, label, tone }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string; tone: "ink" | "paper" }) {
  return (
    <div role="tablist" aria-label={label} className={cn("no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1", tone === "ink" ? "text-cream-100" : "text-ink-900")}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "h-8 shrink-0 rounded-control px-3 text-[12.5px] transition-colors",
            value === o.value ? (tone === "ink" ? "bg-cream-100 text-ink-900" : "bg-ink-900 text-cream-100") : tone === "ink" ? "text-cream-100/60 hover:bg-white/[0.06] hover:text-cream-100" : "text-ink-600 hover:bg-ink-900/[0.05] hover:text-ink-900",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Pick a Demucs model; every figure is measured (see lib/product.ts). */
export function ModelPicker() {
  const [id, setId] = useState(MODEL_FACTS[0].id);
  const m = MODEL_FACTS.find((x) => x.id === id) ?? MODEL_FACTS[0];
  return (
    <div>
      <Pills tone="ink" label="Model" value={id} onChange={setId} options={MODEL_FACTS.map((x) => ({ value: x.id, label: x.id }))} />
      <div role="tabpanel" className="mt-6 border-t border-line-dark pt-6">
        <p className="font-mono text-eyebrow uppercase text-cream-100/45">{m.tag}</p>
        <p className="tnum mt-2 font-serif text-[clamp(3rem,7vw,4.6rem)] leading-none">
          {m.seconds} <span className="text-[0.45em] text-cream-100/55">s</span>
        </p>
        <p className="tnum mt-2 font-mono text-[11.5px] text-cream-100/50">
          {(m.seconds / 30).toFixed(2)}× real time · {BENCH_MACHINE}
        </p>
        <ul className="mt-6 flex flex-wrap gap-x-4 gap-y-2">
          {m.stems.map((s, i) => (
            <li key={s} className="flex items-center gap-2 text-[13px] capitalize">
              <span className="h-2 w-2 rounded-full" style={{ background: colorFor(s, i) }} />
              {s}
            </li>
          ))}
        </ul>
        <dl className="tnum mt-6 grid grid-cols-3 gap-4 border-t border-line-dark pt-4 font-mono text-[11.5px]">
          <div>
            <dt className="text-cream-100/40">Bag</dt>
            <dd className="mt-0.5 text-cream-100/85">
              {m.bag} model{m.bag > 1 ? "s" : ""}
            </dd>
          </div>
          <div>
            <dt className="text-cream-100/40">Weights</dt>
            <dd className="mt-0.5 text-cream-100/85">{m.weightsMb} MB</dd>
          </div>
          <div>
            <dt className="text-cream-100/40">Use for</dt>
            <dd className="mt-0.5 text-cream-100/85">{m.use}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

/** Bundled interface illustrations; links open the actual application. */
export function TourTabs() {
  const [id, setId] = useState(TOUR[0].id);
  const shot = TOUR.find((t) => t.id === id) ?? TOUR[0];
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Pills tone="paper" label="Product tour" value={id} onChange={setId} options={TOUR.map((t) => ({ value: t.id, label: t.label }))} />
        <p className="text-[13px] text-ink-600">{shot.caption}</p>
      </div>
      <div role="tabpanel" className="mt-4 overflow-hidden rounded-panel border border-ink-900 bg-ink-950">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={shot.src} src={shot.src} alt={shot.alt} width={1280} height={720} loading="lazy" decoding="async" className="lyrista-tour-image" />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-ink-600">
        <span>Interface illustration · open the live app to interact</span>
        <a href={id === "studio" || id === "inspector" ? "/studio" : "/workspace"} className="btn btn-ink btn-sm">{id === "studio" || id === "inspector" ? "Open Studio" : "Open Workspace"}</a>
      </div>
    </div>
  );
}

export function CodeTabsClient({ tabs }: { tabs: { label: string; html: string; code: string }[] }) {
  const [i, setI] = useState(0);
  const tab = tabs[i];
  return (
    <div className="overflow-hidden rounded-panel border border-line-dark bg-ink-900">
      <div className="flex h-10 items-center justify-between border-b border-line-dark px-2">
        <div role="tablist" aria-label="Language" className="flex gap-1">
          {tabs.map((t, n) => (
            <button key={t.label} type="button" role="tab" aria-selected={n === i} onClick={() => setI(n)} className={cn("h-7 rounded-md px-2.5 font-mono text-[11px] transition-colors", n === i ? "bg-white/[0.09] text-cream-50" : "text-cream-100/50 hover:text-cream-100")}>
              {t.label}
            </button>
          ))}
        </div>
        <CopyButton text={tab.code} />
      </div>
      <div role="tabpanel" className="max-h-[26rem] overflow-auto [&_pre]:!bg-transparent" dangerouslySetInnerHTML={{ __html: tab.html }} />
    </div>
  );
}

"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/shared";

/* CPU real-time factors measured in this repo (4 vCPU, 30 s clip, no GPU) — see lib/product.ts. */
const RTF: Record<string, { label: string; value: number; measured: boolean }> = {
  htdemucs: { label: "htdemucs · fast", value: 0.75, measured: true },
  htdemucs_ft: { label: "htdemucs_ft · best", value: 3.46, measured: true },
  htdemucs_6s: { label: "htdemucs_6s · 6 stems", value: 0.68, measured: true },
};

const PLANS = [
  { id: "self", name: "Self-hosted", monthly: 0, yearly: 0, minutes: Infinity, cta: "Read the guide", href: "/docs/self-hosting", points: ["Unlimited minutes", "All models and options", "Tunable Basic Pitch MIDI", "Studio FX + 24-bit export", "Your data stays local"] },
  { id: "creator", name: "Creator", monthly: 9, yearly: 90, minutes: 120, cta: "Join waitlist", href: "/signup?plan=creator", points: ["120 GPU minutes / month", "4- and 6-stem models", "MIDI + tempo/key", "7-day retention", "Email support"] },
  { id: "studio", name: "Studio", monthly: 24, yearly: 240, minutes: 600, cta: "Join waitlist", href: "/signup?plan=studio", points: ["600 GPU minutes / month", "Priority queue", "API access", "30-day retention", "Next-day support"] },
];
const OVERAGE = 0.05;

function hours(n: number) {
  if (n < 1) return `${Math.round(n * 60)} min`;
  return `${n.toFixed(n < 10 ? 1 : 0)} h`;
}

export function PricingTable() {
  const [billing, setBilling] = useState<"monthly" | "yearly">("yearly");
  const [minutes, setMinutes] = useState(180);
  const [model, setModel] = useState("htdemucs_ft");

  const cpuHours = (minutes * RTF[model].value) / 60;
  const hosted = PLANS.slice(1).map((p) => {
    const base = billing === "yearly" ? p.yearly / 12 : p.monthly;
    return { ...p, cost: base + Math.max(0, minutes - p.minutes) * OVERAGE };
  });
  const best = hosted.reduce((a, b) => (b.cost < a.cost ? b : a));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div role="group" aria-label="Billing period" className="inline-flex h-9 items-center rounded-control border border-line-strong p-0.5 text-[12.5px]">
          {(["monthly", "yearly"] as const).map((b) => (
            <button key={b} type="button" aria-pressed={billing === b} onClick={() => setBilling(b)} className={cn("h-full rounded-[6px] px-3 capitalize transition-colors", billing === b ? "bg-ink-900 text-cream-100" : "text-ink-600 hover:text-ink-900")}>
              {b}
              {b === "yearly" ? <span className={cn("ml-1.5", billing === b ? "text-cream-100/60" : "text-crimson-700")}>−17%</span> : null}
            </button>
          ))}
        </div>
        <p className="text-[12.5px] text-ink-500">Hosted plans aren&apos;t billing yet. No card collected.</p>
      </div>

      <div className="mt-8 grid border-y border-line md:grid-cols-3">
        {PLANS.map((p) => {
          const price = billing === "yearly" ? p.yearly : p.monthly;
          return (
            <div key={p.id} className="flex flex-col border-b border-line py-8 last:border-b-0 md:border-b-0 md:border-r md:px-8 md:first:pl-0 md:last:border-r-0 md:last:pr-0">
              <p className="font-mono text-eyebrow uppercase text-ink-900/50">{p.name}</p>
              <p className="tnum mt-3 flex items-baseline gap-1.5">
                <span className="font-serif text-[3.2rem] leading-none">{price === 0 ? "Free" : `$${price}`}</span>
                {price ? <span className="text-[13px] text-ink-500">/{billing === "yearly" ? "yr" : "mo"}</span> : null}
              </p>
              <ul className="mt-6 space-y-2 text-[14px] text-ink-700">
                {p.points.map((pt) => (
                  <li key={pt} className="flex gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-crimson-700" />
                    {pt}
                  </li>
                ))}
              </ul>
              <Link href={p.href} className={cn("btn mt-8 self-start", p.id === "self" ? "btn-crimson" : "btn-outline")}>
                {p.cta}
              </Link>
            </div>
          );
        })}
      </div>

      <section aria-labelledby="calc-title" className="mt-16">
        <h2 id="calc-title" className="font-serif text-[2rem] leading-none">
          Usage calculator
        </h2>
        <div className="mt-6 grid gap-8 border-t border-line pt-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="grid gap-6">
            <label className="grid gap-2">
              <span className="flex items-baseline justify-between text-[13px] text-ink-700">
                Audio per month
                <span className="tnum font-mono text-[13px] text-ink-900">{minutes} min</span>
              </span>
              <input type="range" min={10} max={2000} step={10} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="range range-light" style={{ ["--p" as string]: `${((minutes - 10) / 1990) * 100}%` }} aria-label="Minutes of audio per month" />
            </label>
            <div role="radiogroup" aria-label="Model" className="grid gap-1.5">
              <span className="text-[13px] text-ink-700">Model</span>
              <div className="flex flex-wrap gap-2">
                {Object.entries(RTF).map(([id, m]) => (
                  <button key={id} type="button" role="radio" aria-checked={model === id} onClick={() => setModel(id)} className={cn("h-8 rounded-control px-3 text-[12.5px] transition-colors", model === id ? "bg-ink-900 text-cream-100" : "text-ink-700 shadow-[inset_0_0_0_1px_var(--color-line-strong)] hover:bg-ink-900/[0.04]")}>
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <dl className="tnum grid grid-cols-2 gap-x-6 gap-y-5">
            <div>
              <dt className="text-[12px] text-ink-500">Self-hosted, 4 vCPU</dt>
              <dd className="mt-1 font-serif text-[2.2rem] leading-none">{hours(cpuHours)}</dd>
              <dd className="mt-1 text-[12px] text-ink-500">processing · $0</dd>
            </div>
            <div>
              <dt className="text-[12px] text-ink-500">Best hosted plan</dt>
              <dd className="mt-1 font-serif text-[2.2rem] leading-none">${best.cost.toFixed(2)}</dd>
              <dd className="mt-1 text-[12px] text-ink-500">
                {best.name} / month{minutes > best.minutes ? ` incl. $${OVERAGE}/min over ${best.minutes}` : ""}
              </dd>
            </div>
            <p className="col-span-2 text-[11.5px] leading-relaxed text-ink-500">
              CPU time uses a real-time factor of {RTF[model].value}× {RTF[model].measured ? "measured on a 4 vCPU sandbox (30 s clip, no GPU)" : "estimated — not measured here"}. GPU speed isn&apos;t measured in this repo.
            </p>
          </dl>
        </div>
      </section>
    </div>
  );
}

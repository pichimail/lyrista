import type { Metadata } from "next";
import { Check, Plus } from "lucide-react";
import { CtaBand, SpecTable } from "@/components/marketing";
import { PricingTable } from "@/components/pricing";
import { Container, PageHeader } from "@/components/ui";
import { BENCH_MACHINE, MODEL_FACTS } from "@/lib/product";

export const metadata: Metadata = { title: "Pricing", description: "Self-host Lyrista for free. Hosted GPU plans are on a waitlist." };

const ROWS: [string, string, string, string][] = [
  ["Demucs 4-stem (fast, fine-tuned)", "yes", "yes", "yes"],
  ["Demucs 6-stem", "yes", "yes", "yes"],
  ["Isolate · passes · overlap · range", "yes", "yes", "yes"],
  ["Basic Pitch MIDI, tunable", "yes", "yes", "yes"],
  ["Tempo · key · beats · loudness", "yes", "yes", "yes"],
  ["Mix export: pitch + tempo", "yes", "yes", "yes"],
  ["WAV · FLAC · MP3", "yes", "yes", "yes"],
  ["Studio: FX, 24-bit, MIDI export", "yes", "yes", "yes"],
  ["URL import (yt-dlp)", "Config flag", "—", "—"],
  ["Minutes / month", "Unlimited", "120", "600"],
  ["Queue", "Your hardware", "Shared GPU", "Priority GPU"],
  ["Retention", "JOB_TTL_HOURS", "7 days", "30 days"],
  ["API", "Full", "—", "yes"],
];

const mins = (s: number) => (s < 90 ? `${Math.round(s)} s` : `${(s / 60).toFixed(1)} min`);
const HARDWARE = MODEL_FACTS.map((m) => [m.id, `${m.seconds} s`, mins((m.seconds / 30) * 240), `${m.weightsMb} MB`, m.use]);

const FAQ = [
  ["Is self-hosting really free?", "Yes. MIT-licensed code, open models, no usage limits, no telemetry."],
  ["When do hosted plans start?", "No date yet. Joining the waitlist creates an account and nothing else. No card is collected."],
  ["What counts as a minute?", "One minute of input audio per job. Passes and model choice don't change it."],
  ["Can I switch between hosted and self-hosted?", "Same code and API on both. Point WORKER_URL wherever you like."],
  ["Do you train on my audio?", "No. Files are processed, kept until the job expires, then deleted."],
];

export default function PricingPage() {
  return (
    <>
      <PageHeader eyebrow="Pricing" title="Free to self-host." intro="Same code, same models everywhere. Pay only if you want our GPUs." />
      <section className="bg-paper-tex py-14 sm:py-20">
        <Container>
          <PricingTable />

          <section aria-labelledby="compare-title" className="mt-20">
            <h2 id="compare-title" className="font-serif text-[2rem] leading-none">
              Compare
            </h2>
            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-[14px]">
                <thead>
                  <tr className="border-b border-line-strong">
                    <th scope="col" className="py-3 pr-4 font-mono text-[10.5px] font-normal uppercase tracking-[0.12em] text-ink-500">
                      Feature
                    </th>
                    {["Self-hosted", "Creator", "Studio"].map((h) => (
                      <th key={h} scope="col" className="py-3 pr-4 font-serif text-[1.3rem] font-normal">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ROWS.map(([label, ...cells]) => (
                    <tr key={label} className="border-b border-line">
                      <th scope="row" className="py-3 pr-4 font-normal text-ink-700">
                        {label}
                      </th>
                      {cells.map((c, i) => (
                        <td key={i} className={`tnum py-3 pr-4 ${c === "—" ? "text-ink-900/25" : c === "yes" ? "text-crimson-700" : "text-ink-900"}`}>
                          {c === "yes" ? <Check className="h-4 w-4" aria-label="Included" /> : c}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="hardware-title" className="mt-20">
            <h2 id="hardware-title" className="font-serif text-[2rem] leading-none">
              What your hardware can do
            </h2>
            <p className="tnum mt-2 font-mono text-[11px] text-ink-500">Measured: {BENCH_MACHINE}. The 4-minute column is scaled from it.</p>
            <div className="mt-6">
              <SpecTable head={["Model", "30 s clip", "4 min song", "Weights", "Use for"]} rows={HARDWARE} />
            </div>
          </section>

          <section aria-labelledby="pfaq-title" className="mt-20 grid gap-8 lg:grid-cols-[minmax(0,0.6fr)_minmax(0,1.4fr)]">
            <h2 id="pfaq-title" className="font-serif text-[2rem] leading-none">
              Billing questions
            </h2>
            <div className="border-t border-line">
              {FAQ.map(([q, a]) => (
                <details key={q} className="group border-b border-line">
                  <summary className="flex items-center justify-between gap-6 py-4 text-[15px] font-medium">
                    {q}
                    <Plus className="h-4 w-4 shrink-0 opacity-60 transition-transform duration-200 group-open:rotate-45" />
                  </summary>
                  <p className="max-w-2xl pb-5 text-[14.5px] leading-relaxed text-ink-600">{a}</p>
                </details>
              ))}
            </div>
          </section>
        </Container>
      </section>
      <CtaBand title="One command to start." />
    </>
  );
}

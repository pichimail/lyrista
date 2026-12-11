import type { Metadata } from "next";
import { Check } from "lucide-react";
import { PricingTable } from "@/components/pricing";
import { Faq } from "@/components/faq";
import { Container, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Pricing", description: "Self-host Lyrista for free. Hosted GPU plans are on a waitlist." };

const ROWS: [string, string, string, string][] = [
  ["Demucs 4-stem (fast, fine-tuned)", "yes", "yes", "yes"],
  ["Demucs 6-stem", "yes", "yes", "yes"],
  ["Basic Pitch MIDI", "yes", "yes", "yes"],
  ["Tempo + key", "yes", "yes", "yes"],
  ["URL import (yt-dlp)", "Config flag", "—", "—"],
  ["Studio mixdown WAV / MP3", "yes", "yes", "yes"],
  ["Minutes / month", "Unlimited", "120", "600"],
  ["Queue", "Your hardware", "Shared GPU", "Priority GPU"],
  ["Retention", "JOB_TTL_HOURS", "7 days", "30 days"],
  ["API", "Full", "—", "yes"],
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
        </Container>
      </section>
      <section className="bg-paper-tex pb-20 sm:pb-28" aria-labelledby="included-title">
        <Container>
          <h2 id="included-title" className="font-serif text-[2rem] leading-none">
            In every plan
          </h2>
          <ul className="mt-6 grid gap-x-8 gap-y-2 border-t border-line pt-6 text-[14px] text-ink-800 sm:grid-cols-2 lg:grid-cols-3">
            {["4- and 6-stem Demucs", "Basic Pitch MIDI", "Tempo and key", "Studio with FX and meters", "WAV, MP3 and .mid exports", "Project files", "Full API", "MIT source", "No tracking"].map((x) => (
              <li key={x} className="flex items-center gap-2.5">
                <Check className="h-4 w-4 shrink-0 text-crimson-700" />
                {x}
              </li>
            ))}
          </ul>
          <div className="mt-20 grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)]">
            <h2 className="font-serif text-[2rem] leading-none">Questions</h2>
            <Faq />
          </div>
        </Container>
      </section>
    </>
  );
}

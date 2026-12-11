import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CtaBand } from "@/components/marketing";
import { Container, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Use cases", description: "Practice, karaoke, sampling, transcription, teaching and building — step by step." };

const CASES: { name: string; who: string; steps: string[]; href: string; cta: string }[] = [
  { name: "Practice", who: "Players", steps: ["Separate with htdemucs_6s", "Mute your instrument", "Loop the hard bar", "Slow to 0.75×"], href: "/workspace", cta: "Open Workspace" },
  { name: "Karaoke", who: "Singers", steps: ["Isolate vocals", "Keep the instrumental", "Shift pitch to your key", "Export FLAC"], href: "/workspace", cta: "Open Workspace" },
  { name: "Sample", who: "Producers", steps: ["Split with htdemucs_ft · 2 passes", "Open in Studio", "Trim, fade, reverse", "Export 24-bit"], href: "/studio", cta: "Open Studio" },
  { name: "Transcribe", who: "Arrangers", steps: ["Separate the bass", "Raise onset for cleaner notes", "Quantize in Studio", "Export .mid"], href: "/docs/models/basic-pitch", cta: "MIDI settings" },
  { name: "Teach", who: "Educators", steps: ["Solo one part", "A/B against the original", "Read tempo, key, beat grid", "Share the stems"], href: "/docs/workspace", cta: "Workspace guide" },
  { name: "Build", who: "Developers", steps: ["POST /jobs", "Stream progress over SSE", "POST /midi · POST /render", "Ship your own UI"], href: "/docs/api", cta: "API reference" },
];

export default function UseCasesPage() {
  return (
    <>
      <PageHeader eyebrow="Use cases" title="Six ways to take a record apart." />
      <section className="bg-paper-tex py-14 sm:py-20">
        <Container>
          <ul className="border-t border-line">
            {CASES.map((c, i) => (
              <li key={c.name} className="grid gap-5 border-b border-line py-9 md:grid-cols-[3rem_minmax(0,0.8fr)_minmax(0,1.6fr)_auto] md:items-start md:gap-8">
                <span className="tnum font-mono text-[12px] text-crimson-700">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h2 className="font-serif text-[2.4rem] leading-none">{c.name}</h2>
                  <p className="mt-2 font-mono text-eyebrow uppercase text-ink-500">{c.who}</p>
                </div>
                <ol className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                  {c.steps.map((s, n) => (
                    <li key={s} className="flex items-baseline gap-3 border-b border-line pb-2 text-[14px] text-ink-800">
                      <span className="tnum font-mono text-[10.5px] text-ink-500">{n + 1}</span>
                      {s}
                    </li>
                  ))}
                </ol>
                <Link href={c.href} className="group inline-flex items-center gap-1.5 whitespace-nowrap text-[13.5px] font-medium text-crimson-700">
                  {c.cta} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>
      <CtaBand title="Start with one song." />
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container, PageHeader, SectionTitle } from "@/components/ui";
import { LIMITS, MODELS, OUTPUTS } from "@/lib/marketing";

export const metadata: Metadata = { title: "Features", description: "Demucs separation, Basic Pitch MIDI, librosa analysis, a workspace and a browser DAW." };

const FEATURES = [
  { name: "Separation", facts: ["htdemucs_ft · 4 stems", "htdemucs_6s · +guitar, piano", "Shifts · overlap · two-stems", "GPU auto, CPU fallback", "SSE progress + ETA"], href: "/docs/models/demucs" },
  { name: "Transcription", facts: ["Basic Pitch, per stem", "Onset · frame · min length", ".mid via pretty_midi", "Pitch range per stem", "Piano-roll preview"], href: "/docs/models/basic-pitch" },
  { name: "Analysis", facts: ["Tempo · librosa beat track", "Key · Krumhansl profiles", "Confidence score", "On every job"], href: "/docs/models/analysis" },
  { name: "Workspace", facts: ["Upload or URL", "Batch queue", "Real queue position", "Solo · mute · gain", "Selected-stem zip"], href: "/docs/workspace" },
  { name: "Studio", facts: ["Multitrack timeline", "Snap · quantize · loop", "FX rack · meters", "Metronome · undo", "Offline mixdown"], href: "/docs/studio" },
  { name: "Project files", facts: ["Autosave to browser", "Export .json", "Import .json", "Per-track export"], href: "/docs/studio" },
  { name: "Self-hosting", facts: ["docker compose up", "Redis/RQ or in-process", "Hugging Face Spaces", "Pinned versions"], href: "/docs/self-hosting" },
  { name: "API", facts: ["POST /jobs", "SSE /jobs/:id/events", "POST /midi", "POST /convert", "OpenAPI at /docs"], href: "/docs/api" },
];

export default function FeaturesPage() {
  return (
    <>
      <PageHeader eyebrow="Features" title="Everything between the mix and the MIDI." />
      <section className="bg-paper-tex py-14 sm:py-20">
        <Container>
          <SectionTitle index="01" label="Capabilities" title="Eight parts." />
          <ul className="mt-10 border-t border-line">
            {FEATURES.map((f, i) => (
              <li key={f.name} className="grid gap-4 border-b border-line py-8 md:grid-cols-[3rem_minmax(0,1fr)_minmax(0,1.8fr)_auto] md:items-baseline md:gap-8">
                <span className="tnum font-mono text-[12px] text-crimson-700">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="font-serif text-[2.2rem] leading-none">{f.name}</h3>
                <ul className="grid grid-cols-2 gap-x-6 gap-y-1.5 font-mono text-[12px] text-ink-600">
                  {f.facts.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
                <Link href={f.href} className="group inline-flex items-center gap-1.5 text-[13.5px] font-medium text-crimson-700">
                  Docs <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            ))}
          </ul>

          <div className="mt-24">
            <SectionTitle index="02" label="Engine" title="Measured, not claimed." intro="Separation time for 30 s of audio on 4 vCPU, no GPU." />
            <div className="mt-8 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-[14px]">
                <thead>
                  <tr className="border-b border-line-strong">
                    {["Model", "Stems", "Bag", "30 s clip"].map((h) => (
                      <th key={h} scope="col" className="py-3 pr-4 font-mono text-[10.5px] font-normal uppercase tracking-[0.12em] text-ink-500">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {MODELS.map((m) => (
                    <tr key={m.id} className="border-b border-line">
                      <th scope="row" className="py-3 pr-4 font-normal">
                        <Link href="/docs/models/demucs" className="hover:text-crimson-700">
                          {m.id}
                        </Link>
                      </th>
                      <td className="py-3 pr-4 text-ink-600">{m.stems.join(", ")}</td>
                      <td className="tnum py-3 pr-4 text-ink-600">{m.bag}</td>
                      <td className="tnum py-3 pr-4">{m.seconds ? `${m.seconds.toFixed(1)} s` : "not measured"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-24 grid gap-16 lg:grid-cols-2">
            <div>
              <SectionTitle index="03" label="Output" title="Files you get." />
              <ul className="mt-8 border-t border-line">
                {OUTPUTS.map(([name, spec, note]) => (
                  <li key={name} className="grid gap-1 border-b border-line py-3.5 sm:grid-cols-[7rem_minmax(0,1fr)]">
                    <span className="font-medium">{name}</span>
                    <span className="text-[14px] text-ink-600">
                      {spec} <span className="text-ink-500">· {note}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <SectionTitle index="04" label="Limits" title="Defaults, all configurable." />
              <ul className="mt-8 border-t border-line">
                {LIMITS.map(([k, v]) => (
                  <li key={k} className="grid gap-1 border-b border-line py-3.5 sm:grid-cols-[7rem_minmax(0,1fr)]">
                    <span className="font-medium">{k}</span>
                    <span className="text-[14px] text-ink-600">{v}</span>
                  </li>
                ))}
              </ul>
              <Link href="/docs/reference/configuration" className="mt-5 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-crimson-700">
                Every environment variable <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="mt-20 flex flex-wrap gap-2.5">
            <Link href="/workspace" className="btn btn-crimson btn-lg">
              Open Workspace
            </Link>
            <Link href="/studio" className="btn btn-outline btn-lg">
              Open Studio
            </Link>
          </div>
        </Container>
      </section>
    </>
  );
}

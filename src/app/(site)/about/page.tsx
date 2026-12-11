import type { Metadata } from "next";
import Link from "next/link";
import { CtaBand, DataFlow, Papers } from "@/components/marketing";
import { Container, PageHeader, SectionTitle } from "@/components/ui";

export const metadata: Metadata = { title: "About", description: "Why Lyrista exists and whose work it stands on." };

const PRINCIPLES = [
  ["Real or nothing", "Every result comes from a model that ran. Offline workers are reported as offline."],
  ["Local first", "Your audio never leaves your machines when you self-host."],
  ["Open models", "Demucs and Basic Pitch are open source. So is this app."],
  ["Measured claims", "Every timing on this site was recorded in this repository."],
];

const TIMELINE = [
  ["2021", "Hybrid Demucs", "Défossez combines waveform and spectrogram branches."],
  ["2022", "Basic Pitch", "Spotify publishes a lightweight polyphonic transcriber."],
  ["2023", "Hybrid Transformer Demucs", "Cross-domain attention; htdemucs_ft and the 6-stem model."],
  ["2026", "Lyrista 2.0", "Workspace, Studio and a self-hosted worker around those models."],
  ["2026", "Lyrista 2.1", "Isolate, passes, range, tunable MIDI, mix render, track FX."],
];

const CREDITS = [
  ["Demucs", "Alexandre Défossez et al., Meta AI", "MIT", "https://github.com/facebookresearch/demucs"],
  ["Basic Pitch", "Spotify Audio Intelligence Lab", "Apache-2.0", "https://github.com/spotify/basic-pitch"],
  ["librosa", "librosa development team", "ISC", "https://librosa.org"],
  ["Tone.js", "Yotam Mann and contributors", "MIT", "https://tonejs.github.io"],
  ["wavesurfer.js", "katspaugh and contributors", "BSD-3-Clause", "https://wavesurfer.xyz"],
  ["FFmpeg", "FFmpeg developers", "LGPL/GPL", "https://ffmpeg.org"],
];

export default function AboutPage() {
  return (
    <>
      <PageHeader eyebrow="About" title="Pull the record apart. Learn how it was made." intro="Lyrista wraps research-grade open models in tools musicians can actually use." />

      <section className="bg-paper-tex py-14 sm:py-20">
        <Container>
          <ol className="grid border-t border-line md:grid-cols-2">
            {PRINCIPLES.map(([t, b], i) => (
              <li key={t} className="grid grid-cols-[2.5rem_1fr] gap-3 border-b border-line py-7 md:odd:border-r md:odd:pr-8 md:even:pl-8">
                <span className="tnum font-mono text-[12px] text-crimson-700">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h2 className="font-serif text-[1.8rem] leading-none">{t}</h2>
                  <p className="mt-2 text-[14px] text-ink-600">{b}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-20 grid gap-10 lg:grid-cols-[minmax(0,0.6fr)_minmax(0,1.4fr)]">
            <SectionTitle label="Timeline" title="How we got here." />
            <ol className="border-t border-line">
              {TIMELINE.map(([year, title, body]) => (
                <li key={title} className="grid gap-1 border-b border-line py-4 sm:grid-cols-[4rem_14rem_minmax(0,1fr)] sm:items-baseline sm:gap-4">
                  <span className="tnum font-mono text-[12px] text-crimson-700">{year}</span>
                  <span className="font-serif text-[1.4rem] leading-tight">{title}</span>
                  <span className="text-[14px] text-ink-600">{body}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="mt-20">
            <SectionTitle label="Architecture" title="Where your audio goes." action={{ href: "/security", label: "Security" }} />
            <div className="mt-8">
              <DataFlow />
            </div>
          </div>
        </Container>
      </section>

      <section className="bg-ink-tex py-20 text-cream-100 sm:py-24">
        <Container>
          <SectionTitle tone="ink" label="Research" title="The papers behind it." />
          <div className="mt-10">
            <Papers />
          </div>
        </Container>
      </section>

      <section className="bg-paper-tex py-14 sm:py-20">
        <Container>
          <SectionTitle label="Credits" title="Built on." />
          <ul className="mt-8 border-t border-line">
            {CREDITS.map(([name, who, license, href]) => (
              <li key={name} className="grid gap-1 border-b border-line py-4 sm:grid-cols-[10rem_minmax(0,1fr)_8rem]">
                <a href={href} target="_blank" rel="noreferrer" className="font-medium hover:text-crimson-700">
                  {name}
                </a>
                <span className="text-[14px] text-ink-600">{who}</span>
                <span className="font-mono text-[12px] text-ink-500">{license}</span>
              </li>
            ))}
          </ul>
          <p className="mt-8 text-[14px] text-ink-600">
            Full list:{" "}
            <Link href="/docs/reference/licenses" className="text-crimson-700 underline underline-offset-2">
              licenses
            </Link>
            . Say hello:{" "}
            <Link href="/contact" className="text-crimson-700 underline underline-offset-2">
              contact
            </Link>
            .
          </p>
        </Container>
      </section>

      <CtaBand title="See it work." />
    </>
  );
}

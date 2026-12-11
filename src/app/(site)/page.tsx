import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { CodeBlock } from "@/components/code-block";
import { Faq } from "@/components/faq";
import { Hero04 } from "@/components/hero-04";
import { LiveDashboards } from "@/components/live-dashboards";
import { ModelMatrix } from "@/components/model-matrix";
import { StemDemo } from "@/components/stem-demo";
import { Tour } from "@/components/tour";
import { Container, SectionTitle } from "@/components/ui";
import { LOCAL_REMOTE, OPEN_MODELS, OUTPUTS, USE_CASES } from "@/lib/marketing";
import meta from "../../../public/demo/meta.json";

export const metadata: Metadata = {
  title: { absolute: "Lyrista — Stems and MIDI from any track" },
  description: "Self-hosted Demucs stem separation and Basic Pitch MIDI transcription, with a browser DAW to put it back together.",
};

const RING = Array.from({ length: 20 }, (_, i) => `/images/ring/r${String(i % 2 === 0 ? i / 2 + 1 : 10 + (i + 1) / 2).padStart(2, "0")}.jpg`);

const STACK = [
  ["Demucs", "separation", "MIT"],
  ["Basic Pitch", "transcription", "Apache-2.0"],
  ["librosa", "tempo · key", "ISC"],
  ["ffmpeg", "decode", "GPL"],
  ["yt-dlp", "URL import", "Unlicense"],
  ["FastAPI", "worker API", "MIT"],
  ["RQ", "queue", "BSD-2"],
  ["Tone.js", "studio", "MIT"],
  ["wavesurfer.js", "waveforms", "BSD-3"],
];

const STEPS = [
  ["01", "Drop or paste", "Local audio file. ffmpeg normalises to 44.1 kHz WAV."],
  ["02", "Separate", "Demucs htdemucs_ft → vocals, drums, bass, other. htdemucs_6s adds guitar and piano."],
  ["03", "Transcribe", "Basic Pitch turns any stem into a .mid. Open both in Studio."],
];

const PLANS = [
  ["Self-hosted", "Free", "MIT. Unlimited. Your hardware."],
  ["Creator", "$9/mo", "Hosted GPU. 120 min/month. Waitlist."],
  ["Studio", "$24/mo", "600 min, priority queue. Waitlist."],
];

const INSTALL = `git clone https://github.com/pichimail/lyrista && cd lyrista
docker compose up --build
# http://localhost:3000/workspace`;

export default function HomePage() {
  return (
    <>
      <Hero04 images={RING} />

      <section aria-label="Open-source stack" className="bg-ink-tex text-cream-100">
        <div className="no-scrollbar overflow-x-auto">
          <ul className="mx-auto flex w-max min-w-full max-w-none divide-x divide-line-dark border-b border-line-dark lg:w-auto lg:max-w-[1200px]">
            {STACK.map(([name, role, license]) => (
              <li key={name} className="flex min-w-[9.5rem] flex-1 flex-col gap-0.5 px-5 py-5">
                <span className="text-[14px] font-medium">{name}</span>
                <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-cream-100/45">
                  {role} · {license}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-paper-tex py-20 sm:py-28" aria-labelledby="how-title">
        <Container>
          <SectionTitle index="01" label="How it works" title={<span id="how-title">Three steps. All local.</span>} />
          <ol className="mt-12 grid border-t border-line md:grid-cols-3">
            {STEPS.map(([n, title, body]) => (
              <li key={n} className="border-b border-line py-7 md:border-b-0 md:border-r md:px-8 md:first:pl-0 md:last:border-r-0 md:last:pr-0">
                <span className="tnum font-mono text-[12px] text-crimson-700">{n}</span>
                <p className="mt-3 font-serif text-[1.9rem] leading-none">{title}</p>
                <p className="mt-3 max-w-xs text-[14px] leading-relaxed text-ink-600">{body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section className="bg-paper-tex pb-20 sm:pb-28" aria-labelledby="models-title">
        <Container>
          <SectionTitle index="02" label="Models" title={<span id="models-title">Pick speed or quality.</span>} action={{ href: "/docs/models/demucs", label: "Model docs" }} />
          <div className="mt-10">
            <ModelMatrix />
          </div>
        </Container>
      </section>

      <section className="bg-paper-tex pb-20 sm:pb-28" aria-labelledby="tour-title">
        <Container>
          <SectionTitle index="03" label="Product" title={<span id="tour-title">Two apps, one job.</span>} action={{ href: "/workspace", label: "Open Workspace" }} />
          <div className="mt-10">
            <Tour />
          </div>
        </Container>
      </section>

      <section className="bg-paper-tex pb-20 sm:pb-28" aria-labelledby="dash-title">
        <Container>
          <SectionTitle index="03b" label="Live" title={<span id="dash-title">The dashboards, running.</span>} intro="Playable original synthesized stems and authored MIDI. Press play — the same components power /workspace and /studio." />
          <div className="mt-10">
            <LiveDashboards />
          </div>
        </Container>
      </section>

      <section className="bg-ink-tex py-20 text-cream-100 sm:py-28" aria-labelledby="demo-title">
        <Container>
          <SectionTitle tone="ink" index="04" label="Live demo" title={<span id="demo-title">Play the stems. Drag the divider.</span>} action={{ href: "/workspace", label: "Try your own track" }} />
          <div className="mt-10">
            <StemDemo />
          </div>
          <dl className="tnum mt-5 grid grid-cols-2 gap-x-6 gap-y-3 font-mono text-[11px] text-cream-100/55 sm:grid-cols-4">
            <div>
              <dt className="uppercase tracking-[0.12em] text-cream-100/35">Model</dt>
              <dd>
                {meta.model} · {meta.device} · {meta.cpu}
              </dd>
            </div>
            <div>
              <dt className="uppercase tracking-[0.12em] text-cream-100/35">Separation</dt>
              <dd>
                {meta.duration}s of synthesized audio
              </dd>
            </div>
            <div>
              <dt className="uppercase tracking-[0.12em] text-cream-100/35">MIDI</dt>
              <dd>
                bass {meta.midi.bass.notes} authored notes
              </dd>
            </div>
            <div>
              <dt className="uppercase tracking-[0.12em] text-cream-100/35">Analysis</dt>
              <dd>
                {meta.bpm} BPM · {meta.key}
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-[12px] text-cream-100/45">
            Source: “{meta.title}”, {meta.performer}, {meta.excerpt}.{" "}
            <span>{meta.license}</span>
            .
          </p>
        </Container>
      </section>

      <section className="bg-paper-tex py-20 sm:py-28" aria-labelledby="output-title">
        <Container>
          <SectionTitle index="05" label="Output" title={<span id="output-title">What comes out.</span>} />
          <ul className="mt-10 border-t border-line">
            {OUTPUTS.map(([name, spec, note]) => (
              <li key={name} className="grid gap-1 border-b border-line py-4 sm:grid-cols-[10rem_minmax(0,1fr)_minmax(0,1fr)] sm:gap-8">
                <span className="font-serif text-[1.6rem] leading-none">{name}</span>
                <span className="text-[14px] text-ink-800">{spec}</span>
                <span className="text-[13px] text-ink-500">{note}</span>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section className="bg-paper-tex pb-20 sm:pb-28" aria-labelledby="local-title">
        <Container>
          <SectionTitle index="06" label="Local or remote" title={<span id="local-title">Where should the audio go?</span>} />
          <div className="mt-10 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[14px]">
              <thead>
                <tr className="border-b border-line-strong">
                  <th scope="col" className="py-3 pr-4 font-mono text-[10.5px] font-normal uppercase tracking-[0.12em] text-ink-500" />
                  <th scope="col" className="py-3 pr-4 font-serif text-[1.35rem] font-normal">
                    Self-hosted
                  </th>
                  <th scope="col" className="py-3 pr-4 font-serif text-[1.35rem] font-normal">
                    Hosted service
                  </th>
                </tr>
              </thead>
              <tbody>
                {LOCAL_REMOTE.map(([label, local, remote]) => (
                  <tr key={label} className="border-b border-line">
                    <th scope="row" className="py-3 pr-4 font-normal text-ink-500">
                      {label}
                    </th>
                    <td className="py-3 pr-4 text-ink-900">{local}</td>
                    <td className="py-3 pr-4 text-ink-600">{remote}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Container>
      </section>

      <section className="bg-paper-tex pb-20 sm:pb-28" aria-labelledby="uses-title">
        <Container>
          <SectionTitle index="07" label="Use cases" title={<span id="uses-title">Stems are a starting point.</span>} />
          <ul className="mt-10 grid border-t border-line sm:grid-cols-2 lg:grid-cols-3">
            {USE_CASES.map(([name, line]) => (
              <li key={name} className="border-b border-line py-6 sm:px-6 sm:first:pl-0 lg:[&:nth-child(3n+1)]:pl-0">
                <p className="font-serif text-[1.7rem] leading-none">{name}</p>
                <p className="mt-2 text-[14px] text-ink-600">{line}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section className="bg-ink-tex py-20 text-cream-100 sm:py-28" aria-labelledby="run-title">
        <Container>
          <div className="grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
            <div>
              <SectionTitle tone="ink" index="08" label="Run it" title={<span id="run-title">One command.</span>} intro="Web, worker, queue and database. Model weights download on first use, or bake them into the image." />
              <div className="mt-7 flex flex-wrap gap-2.5">
                <Link href="/docs/self-hosting" className="btn btn-cream">
                  Self-hosting guide
                </Link>
                <Link href="/docs/huggingface-spaces" className="btn btn-ghost">
                  Free Spaces worker
                </Link>
              </div>
            </div>
            <CodeBlock code={INSTALL} lang="bash" title="terminal" />
          </div>
        </Container>
      </section>

      <section className="bg-ink-tex pb-20 text-cream-100 sm:pb-28" aria-labelledby="open-title">
        <Container>
          <SectionTitle tone="ink" index="09" label="Open models" title={<span id="open-title">Nothing proprietary.</span>} action={{ href: "/docs/reference/licenses", label: "All licenses" }} />
          <ul className="mt-10 border-t border-line-dark">
            {OPEN_MODELS.map(([name, role, license, href]) => (
              <li key={name} className="border-b border-line-dark">
                <a href={href} target="_blank" rel="noreferrer" className="group grid gap-1 py-4 sm:grid-cols-[12rem_minmax(0,1fr)_8rem_auto] sm:items-baseline sm:gap-6">
                  <span className="font-serif text-[1.6rem] leading-none transition-colors group-hover:text-ember-400">{name}</span>
                  <span className="text-[14px] text-cream-100/70">{role}</span>
                  <span className="font-mono text-[11.5px] text-cream-100/45">{license}</span>
                  <ArrowUpRight className="h-4 w-4 text-cream-100/35 transition-opacity group-hover:opacity-100 sm:justify-self-end" />
                </a>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section className="bg-paper-tex py-20 sm:py-24" aria-labelledby="plans-title">
        <Container>
          <SectionTitle index="10" label="Pricing" title={<span id="plans-title">Free to self-host.</span>} action={{ href: "/pricing", label: "Compare plans" }} />
          <div className="mt-10 grid border-y border-line md:grid-cols-3">
            {PLANS.map(([name, price, body]) => (
              <div key={name} className="border-b border-line py-7 last:border-b-0 md:border-b-0 md:border-r md:px-8 md:first:pl-0 md:last:border-r-0">
                <p className="font-mono text-eyebrow uppercase text-ink-900/50">{name}</p>
                <p className="tnum mt-2 font-serif text-[2.8rem] leading-none">{price}</p>
                <p className="mt-3 text-[14px] text-ink-600">{body}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="bg-paper-tex pb-20 sm:pb-28" aria-labelledby="faq-title">
        <Container>
          <div className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)]">
            <SectionTitle index="11" label="FAQ" title={<span id="faq-title">Straight answers.</span>} />
            <Faq />
          </div>
        </Container>
      </section>

      <section className="bg-crimson-tex py-24 text-cream-100 sm:py-32">
        <Container className="text-center">
          <h2 className="mx-auto max-w-3xl font-serif text-[clamp(2.8rem,7vw,5.8rem)] leading-[0.95] tracking-[-0.015em]">Put the needle down.</h2>
          <div className="mt-9 flex flex-wrap justify-center gap-2.5">
            <Link href="/workspace" className="btn btn-ink btn-lg">
              Open Workspace
            </Link>
            <Link href="/studio" className="btn btn-ghost btn-lg">
              Open Studio
            </Link>
          </div>
        </Container>
      </section>
    </>
  );
}

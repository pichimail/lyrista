import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Faq } from "@/components/faq";
import { Hero04 } from "@/components/hero-04";
import { Benchmarks, CodeTabs, ControlsGrid, CtaBand, DataFlow, Papers, ShortcutGrid } from "@/components/marketing";
import { ModelPicker, TourTabs } from "@/components/marketing-client";
import { StemDemo } from "@/components/stem-demo";
import { Container, SectionTitle } from "@/components/ui";
import { getPosts } from "@/lib/content";
import { formatDate } from "@/lib/shared";
import meta from "../../../public/demo/meta.json";

export const metadata: Metadata = {
  title: { absolute: "Lyrista — Stems and MIDI from any track" },
  description: "Self-hosted Demucs stem separation and Basic Pitch MIDI transcription, with a browser DAW to put it back together.",
};

const RING = Array.from({ length: 20 }, (_, i) => `/images/ring/r${String(i % 2 === 0 ? i / 2 + 1 : 10 + (i + 1) / 2).padStart(2, "0")}.jpg`);

const STACK = [
  ["Demucs", "separation", "MIT"],
  ["Basic Pitch", "transcription", "Apache-2.0"],
  ["librosa", "tempo · key · beats", "ISC"],
  ["ffmpeg", "decode · render", "LGPL/GPL"],
  ["yt-dlp", "URL import", "Unlicense"],
  ["FastAPI", "worker API", "MIT"],
  ["RQ", "queue", "BSD-2"],
  ["Tone.js", "studio", "MIT"],
  ["wavesurfer.js", "waveforms", "BSD-3"],
];

const STEPS = [
  ["01", "Drop or paste", "Any audio file, a batch, or a URL. ffmpeg normalises it."],
  ["02", "Separate", "Demucs: 4 or 6 stems, or one stem and the rest."],
  ["03", "Transcribe", "Basic Pitch turns a stem into a .mid in about a second."],
  ["04", "Arrange", "Open it all in Studio. Mix, add FX, export."],
];

const PLANS = [
  ["Self-hosted", "Free", "MIT. Unlimited. Your hardware."],
  ["Creator", "$9/mo", "Hosted GPU. 120 min/month. Waitlist."],
  ["Studio", "$24/mo", "600 min, priority queue. Waitlist."],
];

const API_TABS = [
  {
    label: "curl",
    lang: "bash",
    code: `# vocals + instrumental, 2 passes, first minute only
curl -F file=@song.flac -F model=htdemucs_ft \\
     -F two_stems=vocals -F shifts=2 -F end=60 \\
     $WORKER_URL/jobs

# live progress (server-sent events)
curl -N $WORKER_URL/jobs/$ID/events

# karaoke mix, down a tone, lossless
curl -X POST $WORKER_URL/jobs/$ID/render \\
     -H 'content-type: application/json' \\
     -d '{"stems":{"instrumental":0},"semitones":-2,"format":"flac"}' \\
     -o karaoke.flac`,
  },
  {
    label: "JavaScript",
    lang: "js",
    code: `const form = new FormData();
form.append("file", file);
form.append("model", "htdemucs_6s");
const job = await fetch("/api/worker/jobs", { method: "POST", body: form }).then((r) => r.json());

const events = new EventSource(\`/api/worker/jobs/\${job.id}/events\`);
events.addEventListener("update", (e) => {
  const { stage, progress, eta_seconds, position } = JSON.parse(e.data);
  console.log(stage, Math.round(progress * 100) + "%", eta_seconds, position);
});`,
  },
  {
    label: "Python",
    lang: "python",
    code: `import requests

worker = "http://127.0.0.1:8000"
job = requests.post(f"{worker}/jobs",
                    files={"file": open("song.flac", "rb")},
                    data={"model": "htdemucs_ft", "shifts": 2}).json()

# ... stream /jobs/{id}/events until status == "done"

notes = requests.post(f"{worker}/midi",
                      json={"job_id": job["id"], "stem": "bass", "min_note_ms": 90}).json()
mix = requests.post(f"{worker}/jobs/{job['id']}/render",
                    json={"stems": {"drums": 0, "bass": -3}, "tempo": 0.9})
open("practice.wav", "wb").write(mix.content)`,
  },
];

export default async function HomePage() {
  const posts = (await getPosts()).slice(0, 3);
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
          <SectionTitle index="01" label="How it works" title={<span id="how-title">Four steps. All local.</span>} />
          <ol className="mt-12 grid border-t border-line sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([n, title, body]) => (
              <li key={n} className="border-b border-line py-7 sm:px-6 sm:odd:border-r sm:odd:pl-0 lg:border-b-0 lg:border-r lg:last:border-r-0 lg:first:pl-0">
                <span className="tnum font-mono text-[12px] text-crimson-700">{n}</span>
                <p className="mt-3 font-serif text-[1.8rem] leading-none">{title}</p>
                <p className="mt-3 max-w-xs text-[14px] leading-relaxed text-ink-600">{body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section className="bg-ink-tex py-20 text-cream-100 sm:py-28" aria-labelledby="demo-title">
        <Container>
          <SectionTitle tone="ink" index="02" label="Live demo" title={<span id="demo-title">Play the demo. Explore the stems.</span>} action={{ href: "/workspace", label: "Try your own track" }} />
          <div className="mt-10">
            <StemDemo />
          </div>
          <dl className="tnum mt-5 grid grid-cols-2 gap-x-6 gap-y-3 font-mono text-[11px] text-cream-100/55 sm:grid-cols-4">
            <div>
              <dt className="uppercase tracking-[0.12em] text-cream-100/35">Model</dt>
              <dd>
                Synthesized demo · local
              </dd>
            </div>
            <div>
              <dt className="uppercase tracking-[0.12em] text-cream-100/35">Separation</dt>
              <dd>
                {meta.duration}s of original audio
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
            {meta.license}
            .
          </p>
        </Container>
      </section>

      <section className="bg-paper-tex py-20 sm:py-28" aria-labelledby="tour-title">
        <Container>
          <SectionTitle index="03" label="Product" title={<span id="tour-title">Two apps. One session.</span>} intro="Workspace splits and transcribes. Studio arranges and mixes. Screens below are from this build." />
          <div className="mt-10">
            <TourTabs />
          </div>
          <div className="mt-12">
            <ShortcutGrid />
          </div>
        </Container>
      </section>

      <section className="bg-ink-tex py-20 text-cream-100 sm:py-28" aria-labelledby="models-title">
        <Container>
          <SectionTitle tone="ink" index="04" label="Models" title={<span id="models-title">Pick speed or polish.</span>} action={{ href: "/models", label: "All models" }} />
          <div className="mt-10 grid gap-14 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-20">
            <ModelPicker />
            <Benchmarks />
          </div>
        </Container>
      </section>

      <section className="bg-paper-tex py-20 sm:py-28" aria-labelledby="controls-title">
        <Container>
          <SectionTitle index="05" label="Controls" title={<span id="controls-title">Every dial, exposed.</span>} action={{ href: "/features", label: "All features" }} />
          <div className="mt-10">
            <ControlsGrid />
          </div>
        </Container>
      </section>

      <section className="bg-ink-tex py-20 text-cream-100 sm:py-28" aria-labelledby="api-title">
        <Container>
          <div className="grid gap-10 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] lg:gap-16">
            <div>
              <SectionTitle tone="ink" index="06" label="API" title={<span id="api-title">Same endpoints the app uses.</span>} />
              <ul className="mt-8 grid gap-2 font-mono text-[12px] text-cream-100/70">
                {["POST /jobs", "GET /jobs/:id/events", "POST /midi", "POST /jobs/:id/render", "GET /jobs/:id/beats"].map((e) => (
                  <li key={e} className="border-b border-line-dark pb-2">
                    {e}
                  </li>
                ))}
              </ul>
              <Link href="/docs/api" className="group mt-6 inline-flex items-center gap-1.5 text-[13.5px] font-medium">
                API reference <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
            <CodeTabs tabs={API_TABS} />
          </div>
        </Container>
      </section>

      <section className="bg-paper-tex py-20 sm:py-28" aria-labelledby="privacy-title">
        <Container>
          <SectionTitle index="07" label="Privacy" title={<span id="privacy-title">Your audio stays on your machines.</span>} action={{ href: "/security", label: "Security" }} />
          <div className="mt-10">
            <DataFlow />
          </div>
        </Container>
      </section>

      <section className="bg-paper-tex pb-20 sm:pb-28" aria-labelledby="plans-title">
        <Container>
          <div className="border-t border-line pt-20 sm:pt-28">
            <SectionTitle index="08" label="Pricing" title={<span id="plans-title">Free to self-host.</span>} action={{ href: "/pricing", label: "Compare plans" }} />
            <div className="mt-10 grid border-y border-line md:grid-cols-3">
              {PLANS.map(([name, price, body]) => (
                <div key={name} className="border-b border-line py-7 last:border-b-0 md:border-b-0 md:border-r md:px-8 md:first:pl-0 md:last:border-r-0">
                  <p className="font-mono text-eyebrow uppercase text-ink-900/50">{name}</p>
                  <p className="tnum mt-2 font-serif text-[2.8rem] leading-none">{price}</p>
                  <p className="mt-3 text-[14px] text-ink-600">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </Container>
      </section>

      <section className="bg-ink-tex py-20 text-cream-100 sm:py-28" aria-labelledby="research-title">
        <Container>
          <SectionTitle tone="ink" index="09" label="Research" title={<span id="research-title">Built on published work.</span>} action={{ href: "/docs/reference/licenses", label: "Licenses" }} />
          <div className="mt-10">
            <Papers />
          </div>
        </Container>
      </section>

      <section className="bg-paper-tex py-20 sm:py-28" aria-labelledby="notes-title">
        <Container>
          <SectionTitle index="10" label="Notes" title={<span id="notes-title">From the worker.</span>} action={{ href: "/blog", label: "All posts" }} />
          <ul className="mt-10 grid border-t border-line md:grid-cols-3">
            {posts.map((p) => (
              <li key={p.slug} className="border-b border-line md:border-b-0 md:border-r md:px-6 md:first:pl-0 md:last:border-r-0">
                <Link href={`/blog/${p.slug}`} className="group block h-full py-6">
                  <span className="tnum font-mono text-[11px] text-ink-500">
                    {formatDate(p.date)} · {p.minutes} min
                  </span>
                  <span className="mt-2 block font-serif text-[1.6rem] leading-tight transition-colors group-hover:text-crimson-700">{p.title}</span>
                  <span className="mt-2 block text-[13.5px] text-ink-600">{p.description}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-20 grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)]">
            <SectionTitle index="11" label="FAQ" title="Straight answers." />
            <Faq />
          </div>
        </Container>
      </section>

      <CtaBand title="Put the needle down." />
    </>
  );
}

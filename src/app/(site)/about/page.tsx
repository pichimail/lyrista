import type { Metadata } from "next";
import Link from "next/link";
import { CodeBlock } from "@/components/code-block";
import { Container, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "About", description: "Why Lyrista exists and whose work it stands on." };

const PRINCIPLES = [
  ["Real or nothing", "Every result comes from a model that ran. Offline workers are reported as offline."],
  ["Local first", "Your audio never leaves your machines when you self-host."],
  ["Open models", "Demucs and Basic Pitch are open source. So is this app."],
  ["Credit", "Model authors and licenses are listed wherever their work appears."],
];

const CREDITS = [
  ["Demucs", "Alexandre Défossez et al., Meta AI", "MIT", "https://github.com/facebookresearch/demucs"],
  ["Basic Pitch", "Spotify Audio Intelligence Lab", "Apache-2.0", "https://github.com/spotify/basic-pitch"],
  ["librosa", "librosa development team", "ISC", "https://librosa.org"],
  ["Tone.js", "Yotam Mann and contributors", "MIT", "https://tonejs.github.io"],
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
          <h2 className="mt-20 font-serif text-[2rem] leading-none">Built on</h2>
          <ul className="mt-6 border-t border-line">
            {CREDITS.map(([name, who, license, href]) => (
              <li key={name} className="grid gap-1 border-b border-line py-4 sm:grid-cols-[10rem_minmax(0,1fr)_7rem]">
                <a href={href} target="_blank" rel="noreferrer" className="font-medium hover:text-crimson-700">
                  {name}
                </a>
                <span className="text-[14px] text-ink-600">{who}</span>
                <span className="font-mono text-[12px] text-ink-500">{license}</span>
              </li>
            ))}
          </ul>
          <p className="mt-10 text-[14px] text-ink-600">
            Full list: <Link href="/docs/reference/licenses" className="text-crimson-700 underline underline-offset-2">licenses</Link>. Say hello: <Link href="/contact" className="text-crimson-700 underline underline-offset-2">contact</Link>.
          </p>
        </Container>
      </section>
      <section className="bg-ink-tex py-20 text-cream-100 sm:py-28" aria-labelledby="arch-title">
        <Container className="grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
          <div>
            <p className="font-mono text-eyebrow uppercase text-cream-100/55">{"// Architecture"}</p>
            <h2 id="arch-title" className="mt-3 font-serif text-title leading-none">
              Two processes, one proxy.
            </h2>
            <p className="mt-4 max-w-md text-[14.5px] leading-relaxed text-cream-100/65">
              The web app never loads a model. It forwards uploads, progress streams and audio files to a Python worker that runs Demucs, Basic Pitch, librosa and ffmpeg.
            </p>
          </div>
          <CodeBlock
            lang="text"
            title="data flow"
            code={`browser
  └─ Next.js (web)            accounts · docs · /api/worker proxy
       └─ FastAPI (worker)    Demucs · Basic Pitch · librosa · ffmpeg
            ├─ Redis/RQ       or an in-process thread
            └─ DATA_DIR       jobs/<id>/{mix,stems,midi,peaks}`}
          />
        </Container>
      </section>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Benchmarks, CtaBand, ShortcutGrid, SpecTable } from "@/components/marketing";
import { Container, PageHeader, SectionTitle } from "@/components/ui";

export const metadata: Metadata = { title: "Features", description: "Every control in Lyrista: separation options, tunable transcription, analysis, the Workspace, the Studio and export." };

const HEAD = ["Control", "Range", "What it does"];

const SECTIONS: { id: string; name: string; line: string; href: string; rows: string[][] }[] = [
  {
    id: "separation",
    name: "Separation",
    line: "Demucs v4. Three models. Real progress.",
    href: "/docs/models/demucs",
    rows: [
      ["Model", "ft · fast · 6-stem", "Quality, speed or stem count"],
      ["Isolate", "any stem", "One stem plus instrumental or backing"],
      ["Passes", "1–5", "Shift-averaged; time scales linearly"],
      ["Overlap", "0.10–0.50", "Smoother joins between segments"],
      ["Range", "start – end", "Process only a slice"],
      ["Batch", "many files", "Queued in order, position shown"],
      ["Device", "CUDA → CPU", "Automatic, with out-of-memory fallback"],
    ],
  },
  {
    id: "transcription",
    name: "Transcription",
    line: "Basic Pitch on any stem, tuned to taste.",
    href: "/docs/models/basic-pitch",
    rows: [
      ["Onset", "0.05–0.95", "Higher: fewer, surer note starts"],
      ["Frame", "0.05–0.95", "Higher: shorter sustained notes"],
      ["Min note", "10–1000 ms", "Drops blips"],
      ["Pitch bends", "on · off", "Keeps slides and vibrato"],
      ["Band", "Hz, per stem", "Bass 30–400 · vocals 80–1100"],
      ["Output", ".mid", "Tempo and GM program set"],
    ],
  },
  {
    id: "analysis",
    name: "Analysis",
    line: "Measured on every job.",
    href: "/docs/models/analysis",
    rows: [
      ["Tempo", "BPM", "librosa beat tracking"],
      ["Beat grid", "seconds", "Ruler above the waveforms"],
      ["Key", "24 keys", "Krumhansl profiles, with confidence"],
      ["Loudness", "LUFS", "EBU R128, integrated"],
      ["True peak", "dBFS", "From the same pass"],
    ],
  },
  {
    id: "workspace",
    name: "Workspace",
    line: "Listen critically before you commit.",
    href: "/docs/workspace",
    rows: [
      ["A/B", "stems · original", "Hear what separation changed"],
      ["Loop", "A – B", "Repeat a phrase"],
      ["Speed", "0.5–1.5×", "Pitch preserved"],
      ["Mix export", "pitch ±12 · tempo 50–150%", "Rendered by ffmpeg on the worker"],
      ["Formats", "WAV · FLAC · MP3 · MIDI", "Per stem or zipped"],
      ["Context menu", "right-click · long-press", "Play, download, rename, transcribe, open in Studio"],
    ],
  },
  {
    id: "studio",
    name: "Studio",
    line: "A multitrack DAW in a browser tab.",
    href: "/docs/studio",
    rows: [
      ["Timeline", "drag · trim · split", "Snap to bar, 1/4, 1/8, 1/16"],
      ["Tracks", "audio · MIDI", "Drag clips between tracks"],
      ["EQ", "3 bands · ±12 dB", "Per track"],
      ["Compressor", "threshold · 4:1", "Per track"],
      ["Sends", "reverb · delay", "Shared buses; delay follows tempo"],
      ["Clips", "gain · fades · reverse", "Non-destructive"],
      ["Master", "gain · limiter · meter", "−1 dB ceiling"],
      ["Timing", "markers · click · tap", "Navigate and keep time"],
      ["Sessions", "save · open", "One JSON file"],
    ],
  },
  {
    id: "export",
    name: "Export",
    line: "What you hear is what renders.",
    href: "/docs/studio",
    rows: [
      ["Mixdown", "WAV 16/24 · MP3", "Offline render, FX included"],
      ["Tracks", "selected · all", "Same chain as playback"],
      ["Range", "all · loop", "Export one section"],
      ["Normalize", "−1 dBFS", "Peak"],
      ["MIDI", ".mid", "Every MIDI track, tempo included"],
    ],
  },
];

export default function FeaturesPage() {
  return (
    <>
      <PageHeader eyebrow="Features" title="Everything between the mix and the MIDI.">
        <nav aria-label="Feature areas" className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="h-8 shrink-0 rounded-full px-3 text-[12.5px] leading-8 text-cream-100/85 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.22)] transition-colors hover:bg-white/[0.07]">
              {s.name}
            </a>
          ))}
        </nav>
      </PageHeader>

      <section className="bg-paper-tex py-6 sm:py-10">
        <Container>
          {SECTIONS.map((s, i) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="grid scroll-mt-24 gap-8 border-b border-line py-12 last:border-b-0 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.5fr)] lg:gap-14">
              <div>
                <span className="tnum font-mono text-[12px] text-crimson-700">{String(i + 1).padStart(2, "0")}</span>
                <h2 id={`${s.id}-title`} className="mt-2 font-serif text-[2.6rem] leading-none">
                  {s.name}
                </h2>
                <p className="mt-3 text-[14.5px] text-ink-600">{s.line}</p>
                <Link href={s.href} className="group mt-5 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-crimson-700">
                  Docs <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
              <SpecTable head={HEAD} rows={s.rows} />
            </section>
          ))}
        </Container>
      </section>

      <section className="bg-ink-tex py-20 text-cream-100 sm:py-24" aria-labelledby="bench-title">
        <Container>
          <SectionTitle tone="ink" label="Benchmarks" title={<span id="bench-title">Measured, not promised.</span>} action={{ href: "/models", label: "Models" }} />
          <div className="mt-10 max-w-3xl">
            <Benchmarks />
          </div>
        </Container>
      </section>

      <section className="bg-paper-tex py-20 sm:py-24" aria-labelledby="keys-title">
        <Container>
          <SectionTitle label="Keyboard" title={<span id="keys-title">Hands on the keys.</span>} action={{ href: "/docs/shortcuts", label: "All shortcuts" }} />
          <div className="mt-10">
            <ShortcutGrid />
          </div>
        </Container>
      </section>

      <CtaBand title="Try it on your own track." />
    </>
  );
}

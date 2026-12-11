import type { Metadata } from "next";
import { Benchmarks, CtaBand, Papers, SpecTable } from "@/components/marketing";
import { Container, PageHeader, SectionTitle } from "@/components/ui";
import { colorFor } from "@/lib/audio";
import { BENCH_MACHINE, MODEL_FACTS } from "@/lib/product";

export const metadata: Metadata = { title: "Models", description: "The open models behind Lyrista — Demucs and Basic Pitch — with timings measured in this repository." };

const SEPARATION = [
  ["model", "htdemucs_ft", "htdemucs_ft · htdemucs · htdemucs_6s"],
  ["two_stems", "—", "Isolate one stem; the rest is summed"],
  ["shifts", "1", "1–5 passes with random time shifts, averaged"],
  ["overlap", "0.25", "0.10–0.50 between segments"],
  ["start · end", "full track", "Seconds; process a slice"],
];
const MIDI = [
  ["onset", "0.5", "0.05–0.95 · note-start confidence"],
  ["frame", "0.3", "0.05–0.95 · sustain confidence"],
  ["min_note_ms", "58", "10–1000 · shortest note kept"],
  ["pitch_bends", "false", "Write bends for slides and vibrato"],
  ["min_hz · max_hz", "per stem", "Bass 30–400 · vocals 80–1100 · guitar 75–1400"],
];

export default function ModelsPage() {
  return (
    <>
      <PageHeader eyebrow="Models" title="Three separators. One transcriber. All open." intro={`Timings: ${BENCH_MACHINE}.`} />

      <section className="bg-paper-tex py-14 sm:py-20">
        <Container>
          <div className="grid border-y border-line md:grid-cols-3">
            {MODEL_FACTS.map((m) => (
              <article key={m.id} className="border-b border-line py-8 last:border-b-0 md:border-b-0 md:border-r md:px-8 md:first:pl-0 md:last:border-r-0 md:last:pr-0">
                <p className="font-mono text-eyebrow uppercase text-crimson-700">{m.tag}</p>
                <h2 className="mt-2 font-mono text-[15px]">{m.id}</h2>
                <p className="tnum mt-5 font-serif text-[3.4rem] leading-none">
                  {m.seconds} <span className="text-[0.4em] text-ink-500">s</span>
                </p>
                <p className="tnum mt-1.5 font-mono text-[11px] text-ink-500">{(m.seconds / 30).toFixed(2)}× real time</p>
                <ul className="mt-6 flex flex-wrap gap-x-3.5 gap-y-1.5">
                  {m.stems.map((s, i) => (
                    <li key={s} className="flex items-center gap-1.5 text-[13px] capitalize">
                      <span className="h-2 w-2 rounded-full" style={{ background: colorFor(s, i) }} />
                      {s}
                    </li>
                  ))}
                </ul>
                <dl className="tnum mt-6 grid grid-cols-3 gap-3 border-t border-line pt-4 font-mono text-[11.5px]">
                  <div>
                    <dt className="text-ink-500">Bag</dt>
                    <dd>{m.bag}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-500">Weights</dt>
                    <dd>{m.weightsMb} MB</dd>
                  </div>
                  <div>
                    <dt className="text-ink-500">Use</dt>
                    <dd>{m.use}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>

          <div className="mt-20 grid gap-14 lg:grid-cols-2">
            <section aria-labelledby="sep-title">
              <h2 id="sep-title" className="font-serif text-[2rem] leading-none">
                Separation options
              </h2>
              <div className="mt-5">
                <SpecTable head={["Field", "Default", "Notes"]} rows={SEPARATION} />
              </div>
            </section>
            <section aria-labelledby="midi-title">
              <h2 id="midi-title" className="font-serif text-[2rem] leading-none">
                Basic Pitch options
              </h2>
              <div className="mt-5">
                <SpecTable head={["Field", "Default", "Notes"]} rows={MIDI} />
              </div>
            </section>
          </div>
        </Container>
      </section>

      <section className="bg-ink-tex py-20 text-cream-100 sm:py-24" aria-labelledby="bench-title">
        <Container>
          <SectionTitle tone="ink" label="Benchmarks" title={<span id="bench-title">How long it takes.</span>} />
          <div className="mt-10 max-w-3xl">
            <Benchmarks />
          </div>
        </Container>
      </section>

      <section className="bg-ink-tex pb-20 text-cream-100 sm:pb-24" aria-labelledby="papers-title">
        <Container>
          <SectionTitle tone="ink" label="Research" title={<span id="papers-title">The papers.</span>} action={{ href: "/docs/reference/licenses", label: "Licenses" }} />
          <div className="mt-10">
            <Papers />
          </div>
        </Container>
      </section>

      <CtaBand title="Run them yourself." />
    </>
  );
}

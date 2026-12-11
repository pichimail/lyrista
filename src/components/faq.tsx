import { Plus } from "lucide-react";

export const FAQS = [
  { q: "Is it really running Demucs?", a: "Yes. The worker runs demucs.separate with the model you pick, on your hardware. If the worker is offline, the app says so instead of pretending." },
  { q: "How long does a track take?", a: "Measured on 4 CPU cores: htdemucs runs at about 0.75× the track length, htdemucs_ft about 3.5×. A CUDA GPU is used automatically and is far faster." },
  { q: "Can I get just an instrumental?", a: "Yes. Isolate vocals and you get two files: vocals and a summed instrumental. Export it in any key or tempo." },
  { q: "What do passes do?", a: "Each pass re-runs the model on a time-shifted copy and averages the results. Cleaner output, linearly slower: 2 passes took 40.9 s against 22.4 s for one." },
  { q: "Do I need a GPU?", a: "No. CPU is the default and works. PyTorch picks up CUDA when present, and falls back to CPU if the GPU runs out of memory." },
  { q: "Which formats can I upload?", a: "Anything ffmpeg can decode: WAV, MP3, FLAC, AAC, OGG, Opus and video containers. Size and length limits are configurable." },
  { q: "Is my audio stored?", a: "Only on the worker's disk, and only until the job expires — 48 hours by default. Delete any job sooner from the Workspace." },
  { q: "Can I use the outputs commercially?", a: "The models are MIT (Demucs) and Apache-2.0 (Basic Pitch). Rights in the source recording are yours to clear." },
];

export function Faq({ tone = "paper" }: { tone?: "paper" | "ink" }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  const line = tone === "paper" ? "border-line" : "border-line-dark";
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className={`border-t ${line}`}>
        {FAQS.map((f) => (
          <details key={f.q} className={`group border-b ${line}`}>
            <summary className="flex items-center justify-between gap-6 py-4 text-[15px] font-medium">
              {f.q}
              <Plus className="h-4 w-4 shrink-0 opacity-60 transition-transform duration-200 group-open:rotate-45" />
            </summary>
            <p className={`max-w-2xl pb-5 text-[14.5px] leading-relaxed ${tone === "paper" ? "text-ink-600" : "text-cream-100/65"}`}>{f.a}</p>
          </details>
        ))}
      </div>
    </>
  );
}

import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { codeToHtml } from "shiki";
import { BENCH, BENCH_FACTS, BENCH_MACHINE, CONTROLS, PAPERS, SHORTCUTS } from "@/lib/product";
import { cn } from "@/lib/shared";
import { CodeTabsClient } from "./marketing-client";
import { Container } from "./ui";

type Tone = "ink" | "paper";
const line = (tone: Tone) => (tone === "ink" ? "border-line-dark" : "border-line");
const dim = (tone: Tone) => (tone === "ink" ? "text-cream-100/50" : "text-ink-500");

/* ------------------------------------------------------------ benchmarks */

export function Benchmarks({ tone = "ink" }: { tone?: Tone }) {
  const max = Math.max(...BENCH.map((b) => b.seconds));
  return (
    <div>
      <ul className={cn("border-t", line(tone))}>
        {BENCH.map((b) => (
          <li key={b.label} className={cn("grid grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_3.8rem] items-center gap-3 border-b py-3 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_4rem]", line(tone))}>
            <span className="min-w-0">
              <span className="block truncate text-[13.5px]">{b.label}</span>
              <span className={cn("block truncate font-mono text-[10.5px]", dim(tone))}>{b.detail}</span>
            </span>
            <span className={cn("block h-1.5", tone === "ink" ? "bg-white/[0.07]" : "bg-ink-900/[0.07]")} role="img" aria-label={`${b.seconds} seconds`}>
              <span className={cn("block h-full", tone === "ink" ? "bg-ember-400" : "bg-crimson-700")} style={{ width: `${(b.seconds / max) * 100}%` }} />
            </span>
            <span className="tnum text-right font-mono text-[12.5px]">{b.seconds} s</span>
          </li>
        ))}
      </ul>
      <dl className="mt-6 grid gap-5 sm:grid-cols-3">
        {BENCH_FACTS.map((f) => (
          <div key={f.label}>
            <dt className={cn("font-mono text-eyebrow uppercase", dim(tone))}>{f.label}</dt>
            <dd className="tnum mt-1.5 font-serif text-[2rem] leading-none">{f.value}</dd>
            <dd className={cn("mt-1 font-mono text-[10.5px]", dim(tone))}>{f.detail}</dd>
          </div>
        ))}
      </dl>
      <p className={cn("tnum mt-6 font-mono text-[10.5px]", dim(tone))}>Measured: {BENCH_MACHINE}. htdemucs_ft from a separate run on the same machine class. GPU not measured.</p>
    </div>
  );
}

/* -------------------------------------------------------------- controls */

export function ControlsGrid({ tone = "paper" }: { tone?: Tone }) {
  return (
    <div className={cn("grid border-t sm:grid-cols-2 lg:grid-cols-4", line(tone))}>
      {CONTROLS.map((c) => (
        <div key={c.group} className={cn("border-b py-6 sm:px-6 sm:odd:border-r sm:odd:pl-0 lg:border-r lg:last:border-r-0 lg:first:pl-0", line(tone))}>
          <Link href={c.href} className="group inline-flex items-center gap-1.5 font-serif text-[1.7rem] leading-none">
            {c.group}
            <ArrowRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
          </Link>
          <dl className="mt-4 grid gap-2">
            {c.items.map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-3 text-[13px]">
                <dt>{k}</dt>
                <dd className={cn("tnum text-right font-mono text-[11.5px]", dim(tone))}>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------- data flow */

const FLOW: { node: string; sub: string; edge?: string }[] = [
  { node: "Browser", sub: "upload · playback", edge: "HTTPS" },
  { node: "Web app", sub: "Next.js · proxy", edge: "private network" },
  { node: "Worker", sub: "Demucs · Basic Pitch", edge: "local disk" },
  { node: "jobs/<id>", sub: "deleted after 48 h" },
];

export function DataFlow({ tone = "paper" }: { tone?: Tone }) {
  return (
    <div>
      <ol className="flex flex-col md:flex-row md:items-stretch">
        {FLOW.map((f, i) => (
          <li key={f.node} className="flex flex-col md:flex-1 md:flex-row md:items-center">
            <div className={cn("shrink-0 rounded-control border px-4 py-3", tone === "ink" ? "border-line-dark-strong" : "border-line-strong")}>
              <p className="text-[14px] font-medium">{f.node}</p>
              <p className={cn("font-mono text-[10.5px]", dim(tone))}>{f.sub}</p>
            </div>
            {f.edge ? (
              <div className="flex items-center gap-2 py-2 pl-5 md:flex-1 md:flex-col md:gap-1 md:px-2 md:py-0" aria-hidden={false}>
                <span className={cn("block h-6 w-px md:h-px md:w-full", tone === "ink" ? "bg-line-dark-strong" : "bg-line-strong")} />
                <span className={cn("whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.1em]", dim(tone))}>{f.edge}</span>
              </div>
            ) : null}
            {i === FLOW.length - 1 ? null : <span className="sr-only">then</span>}
          </li>
        ))}
      </ol>
      <ul className={cn("mt-6 grid gap-x-8 gap-y-2 text-[13.5px] sm:grid-cols-3", tone === "ink" ? "text-cream-100/70" : "text-ink-700")}>
        <li>No third-party inference.</li>
        <li>Worker needs no public port.</li>
        <li>Delete any job instantly.</li>
      </ul>
    </div>
  );
}

/* ---------------------------------------------------------------- papers */

export function Papers({ tone = "ink" }: { tone?: Tone }) {
  return (
    <ul className={cn("border-t", line(tone))}>
      {PAPERS.map((p) => (
        <li key={p.title} className={cn("border-b", line(tone))}>
          <a href={p.href} target="_blank" rel="noreferrer" className="group grid gap-1.5 py-5 md:grid-cols-[minmax(0,1fr)_14rem_auto] md:items-baseline md:gap-8">
            <span>
              <span className="block font-serif text-[1.45rem] leading-tight transition-colors group-hover:text-ember-400">{p.title}</span>
              <span className={cn("mt-1 block text-[13px]", dim(tone))}>{p.authors}</span>
            </span>
            <span className={cn("tnum font-mono text-[11px]", dim(tone))}>
              {p.venue}
              <span className="block">{p.used}</span>
            </span>
            <ArrowUpRight className="hidden h-4 w-4 opacity-40 transition-opacity group-hover:opacity-100 md:block" />
          </a>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------- shortcuts */

export function ShortcutGrid({ tone = "paper" }: { tone?: Tone }) {
  return (
    <div className={cn("grid gap-8 border-t pt-6 md:grid-cols-2", line(tone))}>
      {SHORTCUTS.map((s) => (
        <div key={s.app}>
          <p className={cn("font-mono text-eyebrow uppercase", dim(tone))}>{s.app}</p>
          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-3">
            {s.keys.map(([k, v]) => (
              <div key={k} className="flex items-center gap-2.5 text-[13px]">
                <dt>
                  <kbd className="kbd">{k}</kbd>
                </dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------ spec table */

export function SpecTable({ rows, head, tone = "paper" }: { rows: string[][]; head: string[]; tone?: Tone }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-left text-[13.5px]">
        <thead>
          <tr className={cn("border-b", tone === "ink" ? "border-line-dark-strong" : "border-line-strong")}>
            {head.map((h) => (
              <th key={h} scope="col" className={cn("py-2.5 pr-4 font-mono text-[10.5px] font-normal uppercase tracking-[0.12em]", dim(tone))}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]} className={cn("border-b", line(tone))}>
              {r.map((c, i) =>
                i === 0 ? (
                  <th key={i} scope="row" className="py-2.5 pr-4 font-medium">
                    {c}
                  </th>
                ) : (
                  <td key={i} className={cn("tnum py-2.5 pr-4", i < r.length - 1 ? "font-mono text-[12px]" : "", i === r.length - 1 && (tone === "ink" ? "text-cream-100/65" : "text-ink-600"))}>
                    {c}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------- code tabs */

export async function CodeTabs({ tabs }: { tabs: { label: string; lang: string; code: string }[] }) {
  const rendered = await Promise.all(tabs.map(async (t) => ({ label: t.label, code: t.code, html: await codeToHtml(t.code, { lang: t.lang, theme: "vitesse-dark" }) })));
  return <CodeTabsClient tabs={rendered} />;
}

/* ------------------------------------------------------------------- cta */

export function CtaBand({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <section className="bg-crimson-tex py-20 text-cream-100 sm:py-28">
      <Container className="text-center">
        <h2 className="mx-auto max-w-3xl font-serif text-[clamp(2.6rem,6vw,4.8rem)] leading-[0.96] tracking-[-0.015em]">{title}</h2>
        <div className="mt-8 flex flex-wrap justify-center gap-2.5">
          {children ?? (
            <>
              <Link href="/workspace" className="btn btn-ink btn-lg">
                Open Workspace
              </Link>
              <Link href="/studio" className="btn btn-ghost btn-lg">
                Open Studio
              </Link>
            </>
          )}
        </div>
      </Container>
    </section>
  );
}

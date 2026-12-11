import type { Metadata } from "next";
import Link from "next/link";
import { Container, PageHeader } from "@/components/ui";
import { CHANGELOG } from "@/lib/changelog";
import { cn, formatDate } from "@/lib/shared";

export const metadata: Metadata = {
  title: "Changelog",
  description: "Every Lyrista release.",
  alternates: { types: { "application/rss+xml": "/rss.xml" } },
};

export default function ChangelogPage() {
  return (
    <>
      <PageHeader eyebrow="Changelog" title="Every release.">
        <Link href="/rss.xml" className="btn btn-ghost btn-sm">
          RSS feed
        </Link>
      </PageHeader>
      <section className="bg-paper-tex py-14 sm:py-20">
        <Container>
          <ol className="border-t border-line">
            {CHANGELOG.map((r) => (
              <li key={r.version} id={`v${r.version}`} className="grid scroll-mt-24 gap-4 border-b border-line py-10 md:grid-cols-[12rem_minmax(0,1fr)]">
                <div>
                  <p className="tnum font-mono text-[13px] text-crimson-700">v{r.version}</p>
                  <p className="tnum mt-1 text-[12.5px] text-ink-500">{formatDate(r.date)}</p>
                </div>
                <div>
                  <h2 className="font-serif text-[2rem] leading-none">{r.title}</h2>
                  <p className="mt-2 text-[14.5px] text-ink-600">{r.summary}</p>
                  <ul className="mt-5 space-y-2">
                    {r.items.map((it) => (
                      <li key={it.text} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3 text-[14px] text-ink-800">
                        <span className={cn("font-mono text-[10.5px] uppercase tracking-[0.12em]", it.kind === "New" ? "text-crimson-700" : "text-ink-500")}>{it.kind}</span>
                        <span>{it.text}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            ))}
          </ol>
        </Container>
      </section>
    </>
  );
}

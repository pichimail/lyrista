import Link from "next/link";
import GithubSlugger from "github-slugger";
import { LEGAL, type LegalDoc } from "@/lib/legal";
import { cn } from "@/lib/shared";
import { Container, PageHeader } from "./ui";

export function LegalPage({ doc }: { doc: LegalDoc }) {
  const slugger = new GithubSlugger();
  const sections = doc.sections.map((s) => ({ ...s, id: slugger.slug(s.heading) }));
  return (
    <>
      <PageHeader eyebrow="Legal" title={doc.title} intro={doc.summary}>
        <p className="font-mono text-[11.5px] text-cream-100/55">Updated {doc.updated}</p>
      </PageHeader>
      <section className="bg-paper-tex py-14 sm:py-20">
        <Container className="grid gap-12 lg:grid-cols-[200px_minmax(0,1fr)]">
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <nav aria-label="Legal documents" className="flex flex-wrap gap-x-4 gap-y-2 text-[13.5px] lg:flex-col">
              {Object.values(LEGAL).map((d) => (
                <Link key={d.slug} href={`/${d.slug}`} aria-current={d.slug === doc.slug ? "page" : undefined} className={cn(d.slug === doc.slug ? "text-crimson-700" : "text-ink-600 hover:text-ink-900")}>
                  {d.title}
                </Link>
              ))}
            </nav>
            <ol className="mt-8 hidden space-y-1.5 border-t border-line pt-5 text-[13px] lg:block">
              {sections.map((s, i) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="tnum text-ink-500 hover:text-crimson-700">
                    {String(i + 1).padStart(2, "0")} {s.heading}
                  </a>
                </li>
              ))}
            </ol>
          </aside>
          <article className="prose-lyrista max-w-[42rem]">
            {sections.map((s, i) => (
              <section key={s.id}>
                <h2 id={s.id}>
                  <span className="tnum mr-3 font-mono text-[13px] text-crimson-700">{String(i + 1).padStart(2, "0")}</span>
                  {s.heading}
                </h2>
                {s.body.map((p) => (
                  <p key={p}>{p}</p>
                ))}
                {s.list ? (
                  <ul>
                    {s.list.map((li) => (
                      <li key={li}>{li}</li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ))}
            <p className="mt-12 border-t border-line pt-6 text-[14px]">
              Questions: <Link href="/contact">contact us</Link>.
            </p>
          </article>
        </Container>
      </section>
    </>
  );
}

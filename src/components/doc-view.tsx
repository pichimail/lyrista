import Link from "next/link";
import { notFound } from "next/navigation";
import { DOC_ORDER, docHref, getDoc } from "@/lib/content";
import { MdxContent } from "@/lib/mdx";
import { DocFeedback, DocsToc } from "./docs-ui";

export async function DocView({ slug }: { slug: string }) {
  const doc = await getDoc(slug);
  if (!doc) notFound();
  const i = DOC_ORDER.findIndex((d) => d.slug === slug);
  const prev = i > 0 ? DOC_ORDER[i - 1] : null;
  const next = i < DOC_ORDER.length - 1 ? DOC_ORDER[i + 1] : null;
  return (
    <div className="grid gap-12 xl:grid-cols-[minmax(0,1fr)_190px]">
      <article className="min-w-0 max-w-[46rem]">
        <p className="font-mono text-eyebrow uppercase text-crimson-700">{doc.section}</p>
        <h1 className="mt-3 font-serif text-[clamp(2.4rem,5vw,3.4rem)] leading-none">{doc.title}</h1>
        {doc.description ? <p className="mt-3 text-[16px] leading-relaxed text-ink-600">{doc.description}</p> : null}
        <div className="prose-lyrista mt-8 border-t border-line pt-6">
          <MdxContent source={doc.body} />
        </div>
        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
          <DocFeedback slug={slug || "index"} />
        </div>
        <nav aria-label="Pagination" className="mt-6 grid gap-px border-y border-line sm:grid-cols-2">
          {prev ? (
            <Link href={docHref(prev.slug)} className="py-4 text-[14px] hover:text-crimson-700">
              <span className="block font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink-500">Previous</span>
              {prev.title}
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={docHref(next.slug)} className="py-4 text-[14px] hover:text-crimson-700 sm:text-right">
              <span className="block font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink-500">Next</span>
              {next.title}
            </Link>
          ) : null}
        </nav>
      </article>
      {doc.toc.length ? (
        <aside className="hidden xl:block">
          <DocsToc items={doc.toc} />
        </aside>
      ) : null}
    </div>
  );
}

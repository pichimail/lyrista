import type { Metadata } from "next";
import Link from "next/link";
import { Container, PageHeader } from "@/components/ui";
import { getPosts } from "@/lib/content";
import { cn, formatDate } from "@/lib/shared";

export const metadata: Metadata = { title: "Blog", description: "Engineering notes on stem separation, transcription and self-hosting." };

export default async function BlogPage({ searchParams }: { searchParams: Promise<{ tag?: string }> }) {
  const { tag } = await searchParams;
  const posts = await getPosts();
  const tags = [...new Set(posts.flatMap((p) => p.tags))].sort();
  const shown = tag ? posts.filter((p) => p.tags.includes(tag)) : posts;
  return (
    <>
      <PageHeader eyebrow="Blog" title="Notes from the worker." />
      <section className="bg-paper-tex py-14 sm:py-20">
        <Container>
          <nav aria-label="Tags" className="flex flex-wrap gap-2">
            {[undefined, ...tags].map((t) => (
              <Link key={t ?? "all"} href={t ? `/blog?tag=${encodeURIComponent(t)}` : "/blog"} aria-current={tag === t ? "page" : undefined} className={cn("h-8 rounded-full px-3 text-[12.5px] leading-8 transition-colors", tag === t ? "bg-ink-900 text-cream-100" : "text-ink-700 shadow-[inset_0_0_0_1px_var(--color-line-strong)] hover:bg-ink-900/[0.04]")}>
                {t ?? "All"}
              </Link>
            ))}
          </nav>
          <ul className="mt-10 border-t border-line">
            {shown.map((p) => (
              <li key={p.slug} className="border-b border-line">
                <Link href={`/blog/${p.slug}`} className="group grid gap-2 py-7 md:grid-cols-[10rem_minmax(0,1fr)] md:gap-8">
                  <span className="tnum font-mono text-[12px] text-ink-500">
                    {formatDate(p.date)} · {p.minutes} min
                  </span>
                  <span>
                    <span className="block font-serif text-[2rem] leading-tight transition-colors group-hover:text-crimson-700">{p.title}</span>
                    <span className="mt-1.5 block max-w-xl text-[14.5px] text-ink-600">{p.description}</span>
                    <span className="mt-2 block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-500">{p.tags.join(" · ")}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>
    </>
  );
}

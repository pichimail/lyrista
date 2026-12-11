import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui";
import { getPost, getPosts } from "@/lib/content";
import { MdxContent } from "@/lib/mdx";
import { formatDate } from "@/lib/shared";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return (await getPosts()).map((p) => ({ slug: p.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getPost((await params).slug);
  return post ? { title: post.title, description: post.description, openGraph: { type: "article", publishedTime: post.date, tags: post.tags } } : {};
}

export default async function PostPage({ params }: Props) {
  const post = await getPost((await params).slug);
  if (!post) notFound();
  return (
    <>
      <section className="bg-crimson-tex text-cream-100">
        <Container className="max-w-[820px] pb-12 pt-28 sm:pt-32">
          <p className="tnum font-mono text-eyebrow uppercase text-cream-100/60">
            <Link href="/blog" className="hover:text-cream-100">
              {"// Blog"}
            </Link>{" "}
            · {formatDate(post.date)} · {post.minutes} min read
          </p>
          <h1 className="mt-4 font-serif text-[clamp(2.4rem,5.4vw,4rem)] leading-[1]">{post.title}</h1>
          <p className="mt-4 max-w-xl text-[15px] text-cream-100/70">{post.description}</p>
          <ul className="mt-5 flex flex-wrap gap-2">
            {post.tags.map((t) => (
              <li key={t}>
                <Link href={`/blog?tag=${encodeURIComponent(t)}`} className="rounded-full px-2.5 py-1 text-[11.5px] text-cream-100/80 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.22)] hover:bg-white/[0.06]">
                  {t}
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>
      <section className="bg-paper-tex py-14 sm:py-20">
        <Container className="max-w-[820px]">
          <article className="prose-lyrista">
            <MdxContent source={post.body} />
          </article>
          <p className="mt-14 border-t border-line pt-6 text-[14px]">
            <Link href="/blog" className="text-crimson-700 underline underline-offset-2">
              All posts
            </Link>
          </p>
        </Container>
      </section>
    </>
  );
}

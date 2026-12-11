import type { Metadata } from "next";
import { DocView } from "@/components/doc-view";
import { DOC_ORDER, getDoc } from "@/lib/content";

type Props = { params: Promise<{ slug: string[] }> };

export function generateStaticParams() {
  return DOC_ORDER.filter((d) => d.slug).map((d) => ({ slug: d.slug.split("/") }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const doc = await getDoc((await params).slug.join("/"));
  return doc ? { title: `${doc.title} — Docs`, description: doc.description } : {};
}

export default async function DocPage({ params }: Props) {
  return <DocView slug={(await params).slug.join("/")} />;
}

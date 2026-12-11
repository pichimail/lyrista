import type { ReactNode } from "react";
import { DocsSearch, DocsSidebar } from "@/components/docs-ui";
import { Container } from "@/components/ui";
import { DOC_TREE, docHref } from "@/lib/content";

export default function DocsLayout({ children }: { children: ReactNode }) {
  const tree = DOC_TREE.map((s) => ({ title: s.title, items: s.items.map((i) => ({ title: i.title, href: docHref(i.slug) })) }));
  return (
    <>
      <div className="bg-crimson-tex text-cream-100">
        <Container className="flex flex-col gap-5 pb-8 pt-24 sm:pt-28 md:flex-row md:items-end md:justify-between">
          <p className="font-serif text-[2.6rem] leading-none">Documentation</p>
          <DocsSearch />
        </Container>
      </div>
      <div className="bg-paper-tex">
        <Container className="grid gap-8 py-10 lg:grid-cols-[210px_minmax(0,1fr)] lg:gap-14 lg:py-14">
          <aside className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto">
            <DocsSidebar tree={tree} />
          </aside>
          <div className="min-w-0">{children}</div>
        </Container>
      </div>
    </>
  );
}

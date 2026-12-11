import { evaluate } from "@mdx-js/mdx";
import rehypeShiki from "@shikijs/rehype";
import type { ShikiTransformer } from "shiki";
import type { MDXComponents } from "mdx/types";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import * as runtime from "react/jsx-runtime";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";
import { CopyButton } from "@/components/copy-button";

function Pre(props: ComponentProps<"pre"> & { "data-code"?: string; "data-language"?: string }) {
  const { children, className, style, ...rest } = props;
  const code = rest["data-code"];
  const lang = rest["data-language"];
  return (
    <div className="not-prose my-6 overflow-hidden rounded-panel border border-ink-900">
      <div className="flex h-9 items-center justify-between bg-ink-900 px-3.5 text-cream-100/55">
        <span className="font-mono text-[10.5px] uppercase tracking-[0.12em]">{lang && lang !== "text" ? lang : "code"}</span>
        {code ? <CopyButton text={code} /> : null}
      </div>
      <pre className={className} style={style}>
        {children}
      </pre>
    </div>
  );
}

function A({ href = "", children, ...rest }: ComponentProps<"a">) {
  if (href.startsWith("/") || href.startsWith("#")) {
    return (
      <Link href={href} {...rest}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} target="_blank" rel="noreferrer" {...rest}>
      {children}
    </a>
  );
}

function Table(props: ComponentProps<"table">) {
  return (
    <div className="my-6 overflow-x-auto">
      <table {...props} />
    </div>
  );
}

export function Callout({ children, tone = "note" }: { children: ReactNode; tone?: "note" | "warn" }) {
  return (
    <div className={`my-6 border-l py-1 pl-4 ${tone === "warn" ? "border-ember-500" : "border-crimson-700"}`}>
      <p className="!m-0 font-mono text-[10.5px] uppercase tracking-[0.14em] text-ink-500">{tone === "warn" ? "Heads up" : "Note"}</p>
      <div className="[&>p]:!mb-0 [&>p]:!mt-1">{children}</div>
    </div>
  );
}

function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="kbd">{children}</kbd>;
}

const metaTransformer: ShikiTransformer = {
  name: "lyrista-meta",
  pre(node) {
    node.properties["data-code"] = this.source;
    node.properties["data-language"] = this.options.lang;
  },
};

const components: MDXComponents = { pre: Pre, a: A, table: Table, Callout, Kbd };

export async function MdxContent({ source }: { source: string }) {
  const { default: Content } = await evaluate(source, {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ...(runtime as any),
    remarkPlugins: [remarkGfm],
    rehypePlugins: [
      rehypeSlug,
      [
        rehypeShiki,
        {
          theme: "vitesse-dark",
          transformers: [metaTransformer],
        },
      ],
    ],
  });
  return <Content components={components} />;
}

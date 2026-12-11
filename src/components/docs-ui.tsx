"use client";

import { Search, ThumbsDown, ThumbsUp } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Dialog } from "radix-ui";
import { rateDoc } from "@/app/actions/site";
import { cn } from "@/lib/shared";

type Tree = { title: string; items: { title: string; href: string }[] }[];

export function DocsSidebar({ tree }: { tree: Tree }) {
  const pathname = usePathname();
  const nav = (
    <nav aria-label="Docs" className="space-y-6">
      {tree.map((s) => (
        <div key={s.title}>
          <p className="font-mono text-eyebrow uppercase text-ink-500">{s.title}</p>
          <ul className="mt-2 border-l border-line">
            {s.items.map((it) => {
              const active = pathname === it.href;
              return (
                <li key={it.href}>
                  <Link href={it.href} aria-current={active ? "page" : undefined} className={cn("-ml-px block border-l py-1.5 pl-3.5 text-[13.5px] transition-colors", active ? "border-crimson-700 text-crimson-700" : "border-transparent text-ink-600 hover:border-line-strong hover:text-ink-900")}>
                    {it.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
  return (
    <>
      <details className="border-y border-line lg:hidden">
        <summary className="flex h-11 items-center justify-between text-[13.5px] font-medium">
          Browse docs <span className="font-mono text-[11px] text-ink-500">menu</span>
        </summary>
        <div className="pb-5 pt-2">{nav}</div>
      </details>
      <div className="hidden lg:block">{nav}</div>
    </>
  );
}

export function DocsToc({ items }: { items: { depth: 2 | 3; text: string; id: string }[] }) {
  const [active, setActive] = useState(items[0]?.id);
  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter((e): e is HTMLElement => Boolean(e));
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-80px 0px -65% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [items]);
  return (
    <nav aria-label="On this page" className="sticky top-24">
      <p className="font-mono text-eyebrow uppercase text-ink-500">On this page</p>
      <ul className="mt-3 space-y-1.5 border-l border-line text-[13px]">
        {items.map((i) => (
          <li key={i.id}>
            <a href={`#${i.id}`} className={cn("-ml-px block border-l py-0.5 transition-colors", i.depth === 3 ? "pl-6" : "pl-3", active === i.id ? "border-crimson-700 text-crimson-700" : "border-transparent text-ink-500 hover:text-ink-900")}>
              {i.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function DocFeedback({ slug }: { slug: string }) {
  const [sent, setSent] = useState(false);
  if (sent) return <p className="text-[13px] text-ink-600">Thanks.</p>;
  return (
    <div className="flex items-center gap-2 text-[13px] text-ink-600">
      Helpful?
      {([true, false] as const).map((v) => (
        <button
          key={String(v)}
          type="button"
          aria-label={v ? "Yes" : "No"}
          onClick={async () => {
            await rateDoc(slug, v);
            setSent(true);
          }}
          className="grid h-8 w-8 place-items-center rounded-control text-ink-600 shadow-[inset_0_0_0_1px_var(--color-line-strong)] transition-colors hover:bg-ink-900/[0.05]"
        >
          {v ? <ThumbsUp className="h-3.5 w-3.5" /> : <ThumbsDown className="h-3.5 w-3.5" />}
        </button>
      ))}
    </div>
  );
}

type PagefindResult = { url: string; excerpt: string; meta: { title?: string; section?: string } };
type Pagefind = { search: (q: string) => Promise<{ results: { id: string; data: () => Promise<PagefindResult> }[] } | null> };

let pagefindPromise: Promise<Pagefind> | null = null;
function loadPagefind(): Promise<Pagefind> {
  // Runtime import of the generated bundle; kept out of the bundler graph on purpose.
  pagefindPromise ??= (new Function("p", "return import(p)") as (p: string) => Promise<Pagefind>)("/pagefind/pagefind.js");
  return pagefindPromise;
}

export function DocsSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<PagefindResult[]>([]);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const [cursor, setCursor] = useState(0);
  const seq = useRef(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open || !q.trim()) {
      setResults([]);
      return;
    }
    const id = ++seq.current;
    const t = setTimeout(async () => {
      setState("loading");
      try {
        const pf = await loadPagefind();
        const res = await pf.search(q.trim());
        const data = await Promise.all((res?.results ?? []).slice(0, 8).map((r) => r.data()));
        if (id === seq.current) {
          setResults(data);
          setCursor(0);
          setState("idle");
        }
      } catch {
        pagefindPromise = null;
        if (id === seq.current) setState("error");
      }
    }, 150);
    return () => clearTimeout(t);
  }, [q, open]);

  const go = (url: string) => {
    setOpen(false);
    setQ("");
    router.push(url);
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button type="button" className="flex h-10 w-full items-center gap-2.5 rounded-control px-3 text-[13.5px] text-cream-100/60 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.2)] transition-colors hover:bg-white/[0.05] md:w-80">
          <Search className="h-4 w-4" />
          Search docs
          <kbd className="ml-auto font-mono text-[10.5px] text-cream-100/45">⌘K</kbd>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-black/40" />
        <Dialog.Content className="fixed left-1/2 top-[12vh] z-[81] w-[min(92vw,560px)] -translate-x-1/2 overflow-hidden rounded-panel border border-line bg-paper text-ink-900 outline-none">
          <Dialog.Title className="sr-only">Search documentation</Dialog.Title>
          <Dialog.Description className="sr-only">Powered by Pagefind</Dialog.Description>
          <div className="flex items-center gap-2.5 border-b border-line px-4">
            <Search className="h-4 w-4 text-ink-500" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setCursor((c) => Math.min(c + 1, results.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setCursor((c) => Math.max(c - 1, 0));
                } else if (e.key === "Enter" && results[cursor]) go(results[cursor].url);
              }}
              placeholder="Search — try “SSE” or “GPU”"
              aria-label="Search query"
              className="h-12 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-500"
            />
          </div>
          <ul role="listbox" aria-label="Results" className="max-h-[50vh] overflow-y-auto">
            {state === "error" ? <li className="px-4 py-4 text-[13.5px] text-crimson-700">Search index unavailable.</li> : null}
            {q.trim() && !results.length && state === "idle" ? <li className="px-4 py-4 text-[13.5px] text-ink-500">No matches.</li> : null}
            {results.map((r, i) => (
              <li key={r.url} role="option" aria-selected={i === cursor}>
                <button type="button" onMouseEnter={() => setCursor(i)} onClick={() => go(r.url)} className={cn("block w-full border-b border-line px-4 py-3 text-left", i === cursor && "bg-ink-900/[0.04]")}>
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-[14px] font-medium">{r.meta.title}</span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-500">{r.meta.section}</span>
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-[12.5px] text-ink-600 [&_mark]:bg-transparent [&_mark]:text-crimson-700" dangerouslySetInnerHTML={{ __html: r.excerpt }} />
                </button>
              </li>
            ))}
          </ul>
          <p className="border-t border-line px-4 py-2 font-mono text-[10.5px] text-ink-500">Pagefind · ↑↓ to move · ↵ to open</p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

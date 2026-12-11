import Link from "next/link";
import { footerColumns, site } from "@/lib/site";
import { LogoMark } from "./icons";
import { NewsletterForm } from "./newsletter-form";
import { StatusPill } from "./status-pill";

export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="bg-ink-tex text-cream-100">
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <div className="grid gap-8 border-b border-line-dark py-14 md:grid-cols-[1fr_1fr] md:items-end md:gap-16">
          <div>
            <p className="font-mono text-eyebrow uppercase text-cream-100/45">{"// Release notes"}</p>
            <h2 className="mt-3 font-serif text-[clamp(2rem,3.6vw,3rem)] leading-none">New models, in your inbox.</h2>
          </div>
          <NewsletterForm />
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-10 py-14 sm:grid-cols-3 lg:grid-cols-[1.4fr_repeat(5,minmax(0,1fr))]">
          <div className="col-span-2 sm:col-span-3 lg:col-span-1">
            <Link href="/" className="inline-flex items-center gap-2 text-[15px] font-semibold">
              <LogoMark className="h-[18px] w-[18px]" />
              Lyrista
            </Link>
            <p className="mt-3 max-w-[15rem] text-[13px] leading-relaxed text-cream-100/50">Stems and MIDI on your own hardware.</p>
            <div className="mt-5">
              <StatusPill />
            </div>
          </div>
          {footerColumns.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h3 className="font-mono text-eyebrow uppercase text-cream-100/40">{col.title}</h3>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-[13.5px] text-cream-100/70 transition-colors hover:text-cream-50">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
      <div className="border-t border-line-dark">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-5 py-6 text-[12px] text-cream-100/45 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="tnum">
            © {year} Lyrista · v{site.version} · MIT-licensed code. Model licenses in{" "}
            <Link href="/docs/reference/licenses" className="underline underline-offset-2 hover:text-cream-100">
              the docs
            </Link>
            .
          </p>
          <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-2">
            {footerColumns[4].links.map((l) => (
              <Link key={l.href} href={l.href} className="hover:text-cream-100">
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
      <div aria-hidden className="pointer-events-none select-none overflow-hidden">
        <p className="-mb-[0.18em] text-center font-serif text-[clamp(6rem,25vw,23rem)] leading-[0.8] tracking-[-0.03em] text-cream-100/[0.05]">Lyrista</p>
      </div>
    </footer>
  );
}

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/shared";

export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-[1200px] px-5 sm:px-8", className)}>{children}</div>;
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("font-mono text-eyebrow uppercase", className)}>{children}</p>;
}

/** Crimson page band (the hero-04 field). Owns the page's single h1. */
export function PageHeader({ eyebrow, title, intro, children }: { eyebrow: string; title: ReactNode; intro?: ReactNode; children?: ReactNode }) {
  return (
    <section className="bg-crimson-tex text-cream-100">
      <Container className="pb-12 pt-28 sm:pb-16 sm:pt-32">
        <Eyebrow className="text-cream-100/60">{`// ${eyebrow}`}</Eyebrow>
        <h1 className="mt-4 max-w-3xl font-serif text-[clamp(2.6rem,5.6vw,4.6rem)] leading-[0.98] tracking-[-0.01em]">{title}</h1>
        {intro ? <div className="mt-4 max-w-lg text-[15px] leading-relaxed text-cream-100/70">{intro}</div> : null}
        {children ? <div className="mt-7">{children}</div> : null}
      </Container>
    </section>
  );
}

export function SectionTitle({
  index,
  label,
  title,
  intro,
  tone = "paper",
  action,
}: {
  index?: string;
  label: string;
  title: ReactNode;
  intro?: ReactNode;
  tone?: "paper" | "ink" | "crimson";
  action?: { href: string; label: string };
}) {
  const dim = tone === "paper" ? "text-ink-900/50" : "text-cream-100/55";
  return (
    <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        <Eyebrow className={dim}>{`// ${index ? `${index} · ` : ""}${label}`}</Eyebrow>
        <h2 className="mt-3 font-serif text-title tracking-[-0.01em]">{title}</h2>
        {intro ? <p className={cn("mt-3 max-w-lg text-[15px] leading-relaxed", tone === "paper" ? "text-ink-600" : "text-cream-100/65")}>{intro}</p> : null}
      </div>
      {action ? (
        <Link href={action.href} className={cn("group inline-flex items-center gap-1.5 text-[13.5px] font-medium", tone === "paper" ? "text-crimson-700" : "text-cream-100")}>
          {action.label}
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      ) : null}
    </div>
  );
}

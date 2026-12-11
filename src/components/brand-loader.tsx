import { LogoMark } from "./icons";
import { cn } from "@/lib/shared";

/** Animated typography logo used by route loaders and boot states. */
export function BrandLoader({ label = "Lyrista", className, compact = false }: { label?: string; className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)} role="status" aria-label={`${label} loading`}>
      <LogoMark className="brand-mark h-6 w-6 text-cream-100" />
      {!compact ? <span className="brand-word font-serif text-[1.5rem] leading-none text-cream-100">{label}</span> : null}
    </span>
  );
}

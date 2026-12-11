import { cn } from "@/lib/shared";

/** Minimal shimmering activity label. Uses background-clip text; disabled under reduced motion. */
export function ShimmerText({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("shimmer-text", className)}>{children}</span>;
}

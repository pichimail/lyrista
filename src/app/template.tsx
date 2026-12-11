import type { ReactNode } from "react";

/* Remounts on navigation, giving every route a short, reduced-motion-safe entrance. */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="page-enter">{children}</div>;
}

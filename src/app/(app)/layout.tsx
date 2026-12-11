import { browserPreview } from "@/lib/preview-mode";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { robots: { index: false } };
export const viewport: Viewport = { themeColor: "#0d0a0b", colorScheme: "dark" };

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div id="main" className="flex h-[100dvh] flex-col overflow-hidden bg-ink-950 text-cream-100 [color-scheme:dark]">
      {browserPreview && <div role="status" className="shrink-0 bg-ink-900 px-3 py-2 text-center text-[12px] text-cream-100">Browser preview · Local DAW &amp; demo · AI processing requires a local CPU worker</div>}
      {children}
    </div>
  );
}

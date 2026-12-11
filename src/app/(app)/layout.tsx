import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { browserPreview } from "@/lib/preview-mode";
import { SettingsFx } from "@/components/app/settings-fx";

export const metadata: Metadata = { robots: { index: false } };
export const viewport: Viewport = { themeColor: "#0d0a0b", colorScheme: "dark" };

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div id="main" className="flex h-[100dvh] flex-col overflow-hidden bg-ink-950 text-cream-100 [color-scheme:dark]">
      <SettingsFx />
      {browserPreview && <div role="status" className="shrink-0 bg-ink-900 px-3 py-2 text-center text-[12px] text-cream-100">Browser preview · Demo and local audio editing · AI processing requires the local CPU worker</div>}
      {children}
    </div>
  );
}

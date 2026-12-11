import type { ReactNode } from "react";
import { browserPreview } from "@/lib/preview-mode";
import { SettingsFx } from "@/components/app/settings-fx";
import { SiteFooter } from "@/components/site-footer";
import { HeaderClient as SiteHeader } from "@/components/site-header-client";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SettingsFx />
      {browserPreview && <div role="status" className="shrink-0 bg-ink-900 px-3 py-2 text-center text-[12px] text-cream-100">Browser preview · Demo and local audio editing · AI processing requires the local CPU worker</div>}
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter />
    </>
  );
}

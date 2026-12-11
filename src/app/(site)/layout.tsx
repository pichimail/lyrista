import type { ReactNode } from "react";
import { browserPreview } from "@/lib/preview-mode";
import { SettingsFx } from "@/components/app/settings-fx";
import { SiteFooter } from "@/components/site-footer";
import { HeaderClient as SiteHeader } from "@/components/site-header-client";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="lyrista-site">
      <SettingsFx />
      <div className="sticky top-0 z-50">
        {browserPreview && <div role="status" className="bg-[#111113] px-4 py-2 text-center text-[11px] leading-relaxed text-[#e0d9d1]">Browser preview · Local DAW &amp; demo · AI processing requires a CPU worker</div>}
        <SiteHeader />
      </div>
      <main id="main">{children}</main>
      <SiteFooter />
    </div>
  );
}

import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site-footer";
import { HeaderClient as SiteHeader } from "@/components/site-header-client";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter />
    </>
  );
}

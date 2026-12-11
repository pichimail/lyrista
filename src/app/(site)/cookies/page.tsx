import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = { title: "Cookie Policy", description: LEGAL.cookies.summary };

export default function Page() {
  return <LegalPage doc={LEGAL.cookies} />;
}

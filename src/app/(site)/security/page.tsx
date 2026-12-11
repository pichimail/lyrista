import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = { title: "Security", description: LEGAL.security.summary };

export default function Page() {
  return <LegalPage doc={LEGAL.security} />;
}

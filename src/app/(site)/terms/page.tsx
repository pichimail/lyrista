import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = { title: "Terms of Service", description: LEGAL.terms.summary };

export default function Page() {
  return <LegalPage doc={LEGAL.terms} />;
}

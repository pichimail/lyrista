import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/components/forms";
import { Container, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Contact", description: "Questions about self-hosting, the API, press or security." };

const LINES = [
  ["General", "hello@lyrista.app"],
  ["Security", "security@lyrista.app"],
  ["Privacy", "privacy@lyrista.app"],
];

export default function ContactPage() {
  return (
    <>
      <PageHeader eyebrow="Contact" title="Write to a person." intro="Reply within two working days." />
      <section className="bg-paper-tex py-14 sm:py-20">
        <Container className="grid gap-14 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.7fr)]">
          <div className="relative">
            <ContactForm />
          </div>
          <aside>
            <ul className="border-t border-line">
              {LINES.map(([k, v]) => (
                <li key={k} className="border-b border-line py-4">
                  <p className="font-mono text-eyebrow uppercase text-ink-500">{k}</p>
                  <a href={`mailto:${v}`} className="mt-1 block font-serif text-[1.45rem] leading-tight hover:text-crimson-700">
                    {v}
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-10 font-mono text-eyebrow uppercase text-ink-500">Before you write</p>
            <ul className="mt-4 space-y-2 text-[14px] text-ink-700">
              <li>
                <Link href="/docs/troubleshooting" className="underline underline-offset-2">
                  Something broke
                </Link>
              </li>
              <li>
                <Link href="/docs/self-hosting" className="underline underline-offset-2">
                  Setup questions
                </Link>
              </li>
              <li>
                <Link href="/security" className="underline underline-offset-2">
                  Report a vulnerability
                </Link>
              </li>
            </ul>
          </aside>
        </Container>
      </section>
    </>
  );
}

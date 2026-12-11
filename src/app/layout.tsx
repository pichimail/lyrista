import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/instrument-serif/400-italic.css";
import "@fontsource-variable/inter-tight/index.css";
import "@fontsource-variable/jetbrains-mono/index.css";
import "./globals.css";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }], apple: [{ url: "/apple-icon.svg", type: "image/svg+xml" }] },
  metadataBase: new URL(site.url),
  title: { default: "Lyrista — Stems and MIDI from any track", template: "%s · Lyrista" },
  description: site.description,
  applicationName: "Lyrista",
  openGraph: { title: "Lyrista — Stems and MIDI from any track", description: site.description, siteName: "Lyrista", type: "website" },
  twitter: { card: "summary_large_image", title: "Lyrista", description: site.description },
  alternates: { types: { "application/rss+xml": `${site.url}/rss.xml` } },
};

export const viewport: Viewport = { themeColor: "#7f0e1d", colorScheme: "light" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <a href="#main" className="sr-only z-[100] rounded-md bg-ink-900 px-3 py-2 text-sm text-cream-100 focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}

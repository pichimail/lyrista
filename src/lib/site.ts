export const site = {
  name: "Lyrista",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL === "1" ? "https://lyrista-lime.vercel.app" : "http://localhost:3000"),
  description: "Self-hosted AI music studio. Demucs splits the stems, Basic Pitch writes the MIDI, a browser DAW puts it back together.",
  email: "hello@lyrista.app",
  version: "2.2.0",
  repo: "https://github.com/pichimail/lyrista",
};

export type NavLink = { label: string; href: string };

export const primaryNav: NavLink[] = [
  { label: "Workspace", href: "/workspace" },
  { label: "Studio", href: "/studio" },
  { label: "Features", href: "/features" },
  { label: "Docs", href: "/docs" },
];

export const secondaryNav: NavLink[] = [
  { label: "Models", href: "/models" },
  { label: "Pricing", href: "/pricing" },
  { label: "Blog", href: "/blog" },
];

export const footerColumns: { title: string; links: NavLink[] }[] = [
  {
    title: "Product",
    links: [
      { label: "Workspace", href: "/workspace" },
      { label: "Studio", href: "/studio" },
      { label: "Features", href: "/features" },
      { label: "Models", href: "/models" },
      { label: "Use cases", href: "/use-cases" },
      { label: "Pricing", href: "/pricing" },
      { label: "Changelog", href: "/changelog" },
    ],
  },
  {
    title: "Developers",
    links: [
      { label: "Docs", href: "/docs" },
      { label: "Quickstart", href: "/docs/quickstart" },
      { label: "API", href: "/docs/api" },
      { label: "Self-hosting", href: "/docs/self-hosting" },
      { label: "Status", href: "/status" },
    ],
  },
  {
    title: "Models",
    links: [
      { label: "Demucs", href: "/docs/models/demucs" },
      { label: "Basic Pitch", href: "/docs/models/basic-pitch" },
      { label: "Tempo & key", href: "/docs/models/analysis" },
      { label: "Licenses", href: "/docs/reference/licenses" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "Blog", href: "/blog" },
      { label: "Contact", href: "/contact" },
      { label: "Log in", href: "/login" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Terms", href: "/terms" },
      { label: "Privacy", href: "/privacy" },
      { label: "Cookies", href: "/cookies" },
      { label: "Security", href: "/security" },
    ],
  },
];

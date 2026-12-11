/* MDX content loaders for docs and blog (server only). */
import fs from "node:fs/promises";
import path from "node:path";
import GithubSlugger from "github-slugger";
import matter from "gray-matter";

const ROOT = path.join(process.cwd(), "content");

export type DocItem = { title: string; slug: string };
export type DocSection = { title: string; items: DocItem[] };

export const DOC_TREE: DocSection[] = [
  {
    title: "Start",
    items: [
      { title: "Introduction", slug: "" },
      { title: "Quickstart", slug: "quickstart" },
      { title: "Self-hosting", slug: "self-hosting" },
      { title: "Worker won't start", slug: "worker-troubleshooting" },
      { title: "Hugging Face Spaces", slug: "huggingface-spaces" },
      { title: "Integrate Lyrista", slug: "integrations" },
    ],
  },
  {
    title: "Product",
    items: [
      { title: "Workspace", slug: "workspace" },
      { title: "Studio", slug: "studio" },
      { title: "Shortcuts", slug: "shortcuts" },
    ],
  },
  {
    title: "Models",
    items: [
      { title: "Demucs", slug: "models/demucs" },
      { title: "Basic Pitch", slug: "models/basic-pitch" },
      { title: "Speech (STT)", slug: "models/stt" },
      { title: "Tempo & key", slug: "models/analysis" },
    ],
  },
  {
    title: "API",
    items: [
      { title: "Overview", slug: "api" },
      { title: "Jobs", slug: "api/jobs" },
      { title: "MIDI", slug: "api/midi" },
      { title: "Render", slug: "api/render" },
      { title: "Speech-to-text", slug: "api/stt" },
      { title: "Lyrics & metadata", slug: "api/lyrics" },
      { title: "Errors", slug: "api/errors" },
    ],
  },
  {
    title: "Reference & build",
    items: [
      { title: "Configuration", slug: "reference/configuration" },
      { title: "BYOK & API keys", slug: "reference/byok" },
      { title: "Licenses", slug: "reference/licenses" },
    ],
  },
];

export const DOC_ORDER: DocItem[] = DOC_TREE.flatMap((s) => s.items);
export const docHref = (slug: string) => (slug ? `/docs/${slug}` : "/docs");

export type TocEntry = { depth: 2 | 3; text: string; id: string };

export function extractToc(source: string): TocEntry[] {
  const slugger = new GithubSlugger();
  const out: TocEntry[] = [];
  let fenced = false;
  for (const line of source.split("\n")) {
    if (/^```/.test(line.trim())) fenced = !fenced;
    if (fenced) continue;
    const m = /^(##|###)\s+(.+?)\s*#*\s*$/.exec(line);
    if (!m) continue;
    const text = m[2].replace(/`([^`]+)`/g, "$1").replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
    out.push({ depth: m[1].length === 2 ? 2 : 3, text, id: slugger.slug(text) });
  }
  return out;
}

export function readingMinutes(source: string) {
  const words = source.replace(/```[\s\S]*?```/g, " ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

export function plainText(source: string) {
  return source
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/[#>*_`|[\]()-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type Doc = { slug: string; title: string; description: string; body: string; toc: TocEntry[]; section: string };

export async function getDoc(slug: string): Promise<Doc | null> {
  const item = DOC_ORDER.find((d) => d.slug === slug);
  if (!item) return null;
  try {
    const raw = await fs.readFile(path.join(ROOT, "docs", `${slug || "index"}.mdx`), "utf8");
    const { data, content } = matter(raw);
    const section = DOC_TREE.find((s) => s.items.some((i) => i.slug === slug))?.title ?? "Docs";
    return { slug, title: String(data.title ?? item.title), description: String(data.description ?? ""), body: content, toc: extractToc(content), section };
  } catch {
    return null;
  }
}

export type Post = { slug: string; title: string; description: string; date: string; tags: string[]; author: string; minutes: number; body: string };

export async function getPosts(): Promise<Post[]> {
  const dir = path.join(ROOT, "blog");
  const files = (await fs.readdir(dir)).filter((f) => f.endsWith(".mdx"));
  const posts = await Promise.all(
    files.map(async (file) => {
      const { data, content } = matter(await fs.readFile(path.join(dir, file), "utf8"));
      return {
        slug: file.replace(/\.mdx$/, ""),
        title: String(data.title),
        description: String(data.description ?? ""),
        date: new Date(data.date as string | Date).toISOString(),
        tags: Array.isArray(data.tags) ? (data.tags as string[]) : [],
        author: String(data.author ?? "Lyrista"),
        minutes: readingMinutes(content),
        body: content,
      } satisfies Post;
    }),
  );
  return posts.sort((a, b) => b.date.localeCompare(a.date));
}

export async function getPost(slug: string) {
  return (await getPosts()).find((p) => p.slug === slug) ?? null;
}

export async function searchRecords() {
  const docs = await Promise.all(DOC_ORDER.map((d) => getDoc(d.slug)));
  const posts = await getPosts();
  return [
    ...docs.filter((d): d is Doc => d !== null).map((d) => ({ url: docHref(d.slug), title: d.title, section: d.section, content: `${d.description} ${plainText(d.body)}` })),
    ...posts.map((p) => ({ url: `/blog/${p.slug}`, title: p.title, section: "Blog", content: `${p.description} ${plainText(p.body)}` })),
  ];
}

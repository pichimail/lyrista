import { CHANGELOG } from "@/lib/changelog";
import { getPosts } from "@/lib/content";
import { site } from "@/lib/site";

export const dynamic = "force-static";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function GET() {
  const posts = await getPosts();
  const items = [
    ...CHANGELOG.map((r) => ({ title: `v${r.version} — ${r.title}`, link: `${site.url}/changelog#v${r.version}`, date: r.date, description: r.summary })),
    ...posts.map((p) => ({ title: p.title, link: `${site.url}/blog/${p.slug}`, date: p.date, description: p.description })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>Lyrista — changelog and notes</title>
<link>${site.url}/changelog</link>
<description>Releases and engineering notes from Lyrista.</description>
<language>en</language>
<atom:link href="${site.url}/rss.xml" rel="self" type="application/rss+xml"/>
${items
  .map(
    (i) => `<item><title>${esc(i.title)}</title><link>${i.link}</link><guid isPermaLink="true">${i.link}</guid><pubDate>${new Date(i.date).toUTCString()}</pubDate><description>${esc(i.description)}</description></item>`,
  )
  .join("\n")}
</channel>
</rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}

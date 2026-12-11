import type { MetadataRoute } from "next";
import { DOC_ORDER, docHref, getPosts } from "@/lib/content";
import { site } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const pages = ["", "/workspace", "/studio", "/features", "/models", "/use-cases", "/pricing", "/about", "/contact", "/blog", "/docs", "/changelog", "/status", "/login", "/signup", "/terms", "/privacy", "/cookies", "/security"];
  const posts = await getPosts();
  return [
    ...pages.map((p) => ({ url: `${site.url}${p}`, lastModified: now, priority: p === "" ? 1 : 0.6 })),
    ...DOC_ORDER.filter((d) => d.slug).map((d) => ({ url: `${site.url}${docHref(d.slug)}`, lastModified: now, priority: 0.5 })),
    ...posts.map((p) => ({ url: `${site.url}/blog/${p.slug}`, lastModified: new Date(p.date), priority: 0.5 })),
  ];
}

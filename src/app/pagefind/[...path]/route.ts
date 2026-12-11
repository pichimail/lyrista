/* Serves a Pagefind index built at runtime from the MDX docs + blog (Node API, no postbuild step). */
import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { searchRecords } from "@/lib/content";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let building: Promise<string> | null = null;

async function build(): Promise<string> {
  const pagefind = await import("pagefind");
  const { index, errors } = await pagefind.createIndex({});
  if (!index) throw new Error(`pagefind: ${errors.join(", ")}`);
  for (const r of await searchRecords()) {
    await index.addCustomRecord({ url: r.url, content: r.content, language: "en", meta: { title: r.title, section: r.section } });
  }
  const out = await mkdtemp(path.join(os.tmpdir(), "lyrista-pagefind-"));
  await index.writeFiles({ outputPath: out });
  await pagefind.close();
  return out;
}

const TYPES: Record<string, string> = { ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".wasm": "application/wasm" };

export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await ctx.params;
  const rel = parts.join("/");
  if (rel.includes("..")) return new Response("Bad path", { status: 400 });
  building ??= build().catch((error: unknown) => {
    building = null;
    throw error;
  });
  let dir: string;
  try {
    dir = await building;
  } catch (error) {
    return Response.json({ error: { code: "search_unavailable", message: String(error) } }, { status: 503 });
  }
  try {
    const data = await readFile(path.join(/*turbopackIgnore: true*/ dir, rel));
    return new Response(data, { headers: { "Content-Type": TYPES[path.extname(rel)] ?? "application/octet-stream", "Cache-Control": "public, max-age=600" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

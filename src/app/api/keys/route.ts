import { createHash, randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { apiKeys } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const hash = (key: string) => createHash("sha256").update(key).digest("hex");

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: { code: "unauthorized", message: "Log in to manage API keys." } }, { status: 401 });
  const rows = await db
    .select({ id: apiKeys.id, name: apiKeys.name, prefix: apiKeys.prefix, lastUsedAt: apiKeys.lastUsedAt, createdAt: apiKeys.createdAt })
    .from(apiKeys)
    .where(eq(apiKeys.userId, user.id))
    .orderBy(apiKeys.createdAt);
  return Response.json({ data: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString(), lastUsedAt: r.lastUsedAt?.toISOString() ?? null })) });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: { code: "unauthorized", message: "Log in to generate a key." } }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { name?: string };
  const name = String(body.name ?? "Integration").slice(0, 60) || "Integration";
  const key = `lyr_${randomBytes(24).toString("base64url")}`;
  const [row] = await db
    .insert(apiKeys)
    .values({ userId: user.id, name, prefix: key.slice(0, 12), hash: hash(key) })
    .returning({ id: apiKeys.id });
  return Response.json({ data: { id: row.id, name, key, prefix: key.slice(0, 12) } }, { status: 201 });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: { code: "unauthorized", message: "Log in." } }, { status: 401 });
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id)) return Response.json({ error: { code: "bad_request", message: "Bad key id." } }, { status: 400 });
  await db.delete(apiKeys).where(and(eq(apiKeys.id, id), eq(apiKeys.userId, user.id)));
  return Response.json({ ok: true });
}

import { createHash, randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { apiKeys } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const unauthorized = () => Response.json({ error: { code: "unauthorized", message: "Log in to manage API keys." } }, { status: 401 });
const hash = (key: string) => createHash("sha256").update(key).digest("hex");
const KEY_PREFIX = "lyr_";

/** List the signed-in user's keys (prefix + dates only — hashes never leave the DB). */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const rows = await db
    .select({ id: apiKeys.id, name: apiKeys.name, prefix: apiKeys.prefix, lastUsedAt: apiKeys.lastUsedAt, createdAt: apiKeys.createdAt })
    .from(apiKeys)
    .where(eq(apiKeys.userId, user.id))
    .orderBy(apiKeys.createdAt);
  return Response.json({ data: rows.map((r) => ({ ...r, lastUsedAt: r.lastUsedAt?.getTime() ?? null, createdAt: r.createdAt.getTime() })) });
}

/** Create a key. The full key is returned exactly once. */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as { name?: string };
  const name = String(body.name ?? "").trim().slice(0, 60) || "key";
  const key = `${KEY_PREFIX}${randomBytes(24).toString("base64url")}`;
  const [row] = await db
    .insert(apiKeys)
    .values({ userId: user.id, name, prefix: key.slice(0, 12), hash: hash(key) })
    .returning({ id: apiKeys.id, createdAt: apiKeys.createdAt });
  return Response.json({ data: { id: row.id, name, prefix: key.slice(0, 12), key, createdAt: row.createdAt.getTime() } }, { status: 201 });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id)) return Response.json({ error: { code: "invalid_id", message: "id must be a number." } }, { status: 422 });
  await db.delete(apiKeys).where(and(eq(apiKeys.id, id), eq(apiKeys.userId, user.id)));
  return Response.json({ ok: true });
}


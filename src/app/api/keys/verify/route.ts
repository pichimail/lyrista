import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { databaseEnabled } from "@/lib/preview-mode";
import { apiKeys, users } from "@/db/schema";

export const dynamic = "force-dynamic";

const hash = (key: string) => createHash("sha256").update(key).digest("hex");

/** POST { "key": "lyr_…" } — used by external clients integrating with a deployed Lyrista. */
export async function POST(req: Request) {
  if (!databaseEnabled) return Response.json({ valid: false, error: "Backend not configured" }, { status: 503 });
  const body = (await req.json().catch(() => ({}))) as { key?: string };
  if (typeof body.key !== "string" || body.key.length < 20) return Response.json({ valid: false }, { status: 401 });
  const [row] = await db
    .select({ keyId: apiKeys.id, owner: users.name })
    .from(apiKeys)
    .innerJoin(users, eq(users.id, apiKeys.userId))
    .where(eq(apiKeys.hash, hash(body.key)))
    .limit(1);
  if (!row) return Response.json({ valid: false }, { status: 401 });
  await db.update(apiKeys).set({ lastUsedAt: new Date() }).where(eq(apiKeys.id, row.keyId));
  return Response.json({ valid: true, keyName: "…" + body.key.slice(-4), owner: row.owner });
}

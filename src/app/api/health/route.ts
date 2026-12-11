import { db } from "@/db";
import { databaseEnabled } from "@/lib/preview-mode";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!databaseEnabled) return Response.json({ ok: true, mode: "browser-preview", database: false, worker: false });
  try {
    await db.execute(sql`select 1`);
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 500 });
  }
}

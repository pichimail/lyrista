import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { guestJobs, userJobs } from "@/db/schema";
import { getCurrentUser, peekGuestId } from "@/lib/auth";

export const dynamic = "force-dynamic";

const unauthorized = () => Response.json({ error: { code: "unauthorized", message: "Log in to sync jobs." } }, { status: 401 });
const ID = /^[a-f0-9]{12}$/;

/** Signed-out visitors get an empty list (200) — the Workspace probes this on load. Writes still require a session. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ signedIn: false, data: [] });
  const rows = await db
    .select({ id: userJobs.jobId, name: userJobs.name, model: userJobs.model, createdAt: userJobs.createdAt })
    .from(userJobs)
    .where(eq(userJobs.userId, user.id))
    .orderBy(desc(userJobs.createdAt))
    .limit(100);
  return Response.json({ signedIn: true, data: rows.map((r) => ({ ...r, createdAt: r.createdAt.getTime() })) });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as { id?: string; name?: string; model?: string };
  if (!body.id || !ID.test(body.id)) return Response.json({ error: { code: "invalid_id", message: "Bad job id." } }, { status: 422 });
  const guest = await peekGuestId();
  const [owned] = await db.select({ id: userJobs.id }).from(userJobs).where(and(eq(userJobs.userId, user.id), eq(userJobs.jobId, body.id))).limit(1);
  const [guestOwned] = guest ? await db.select({ id: guestJobs.id }).from(guestJobs).where(and(eq(guestJobs.guestId, guest), eq(guestJobs.jobId, body.id))).limit(1) : [];
  if (!owned && !guestOwned) return Response.json({ error: { code: "not_found", message: "Job not owned by this session." } }, { status: 404 });
  await db
    .insert(userJobs)
    .values({ userId: user.id, jobId: body.id, name: String(body.name ?? "Untitled").slice(0, 120), model: String(body.model ?? "htdemucs_ft").slice(0, 40) })
    .onConflictDoUpdate({ target: [userJobs.userId, userJobs.jobId], set: { name: String(body.name ?? "Untitled").slice(0, 120) } });
  return Response.json({ ok: true }, { status: 201 });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!ID.test(id)) return Response.json({ error: { code: "invalid_id", message: "Bad job id." } }, { status: 422 });
  await db.delete(userJobs).where(and(eq(userJobs.userId, user.id), eq(userJobs.jobId, id)));
  return Response.json({ ok: true });
}

/* Truthful status: database, worker, and the supervisor that keeps the worker alive. */
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { browserPreview } from "@/lib/preview-mode";
import { ensureWorker, getStatus, WORKER_URL } from "@/lib/worker-supervisor";
import { probeWorker } from "@/lib/worker";

export const dynamic = "force-dynamic";

export async function GET() {
  const started = Date.now();
  let database = false;
  let dbLatency: number | null = null;
  try {
    if (browserPreview) throw new Error("Database disabled in browser preview");
    await db.execute(sql`select 1`);
    database = true;
    dbLatency = Date.now() - started;
  } catch {
    database = false;
  }

  // Self-heal first: boots the Python worker if it isn't running, then probes it.
  const sup = await ensureWorker();
  const w = await probeWorker(3000);
  const s = getStatus();

  return Response.json(
    {
      ok: database && w.ok,
      database,
      dbLatency,
      worker: w.ok
        ? {
            ok: true,
            latency: w.latency,
            device: w.health.device,
            queue: w.health.queue,
            queued: w.health.queued,
            version: w.health.version,
            ytdlp: w.health.ytdlp,
            concurrency: w.health.concurrency ?? null,
            models: w.health.models?.map((m) => m.id) ?? [],
          }
        : { ok: false, error: w.error, supervisor: { state: s.state, detail: s.detail } },
      supervisor: { state: s.state, detail: s.detail, autostart: s.autostart },
      checkedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

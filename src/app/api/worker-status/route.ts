/* Supervisor status for the Workspace banner — distinguishes "offline" from "starting". */
import { ensureWorker } from "@/lib/worker-supervisor";
import { probeWorker } from "@/lib/worker";

export const dynamic = "force-dynamic";

export async function GET() {
  const sup = await ensureWorker();
  // The supervisor returns before its own health probe settles; retry so a transient
  // timeout doesn't read as "offline" while the worker is genuinely up.
  let w = await probeWorker(2000);
  if (!w.ok && sup.state === "online") w = await probeWorker(3000);
  return Response.json(
    {
      state: sup.state,
      detail: sup.detail,
      autostart: sup.autostart,
      startedAt: sup.startedAt,
      readyAt: sup.readyAt,
      online: w.ok,
      health: w.ok ? w.health : null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

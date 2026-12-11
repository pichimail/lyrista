import { sql } from "drizzle-orm";
import type { Metadata } from "next";
import { AutoRefresh } from "@/components/auto-refresh";
import { Container, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { browserPreview } from "@/lib/preview-mode";
import { cn } from "@/lib/shared";
import { probeWorker } from "@/lib/worker";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Status", description: "Live health of the web app, database and audio worker." };

export default async function StatusPage() {
  const t0 = Date.now();
  const database = browserPreview ? null : await db
    .execute(sql`select 1`)
    .then(() => Date.now() - t0)
    .catch(() => null);
  const worker = await probeWorker(3000);
  const rows: { name: string; ok: boolean; detail: string; latency: number | null }[] = [
    { name: "Web app", ok: true, detail: "Serving this page", latency: 0 },
    { name: "Database", ok: database !== null, detail: database !== null ? "PostgreSQL reachable" : "Unreachable", latency: database },
    {
      name: "Audio worker",
      ok: worker.ok,
      detail: worker.ok ? `${worker.health.device.toUpperCase()} · queue ${worker.health.queue} · ${worker.health.queued} waiting` : worker.error,
      latency: worker.ok ? worker.latency : null,
    },
  ];
  const allOk = rows.every((r) => r.ok);

  return (
    <>
      <AutoRefresh seconds={30} />
      <PageHeader eyebrow="Status" title={allOk ? "All systems normal." : "Something is down."} intro={`Checked ${new Date().toLocaleTimeString("en-GB", { timeZone: "UTC" })} UTC · refreshes every 30 s.`} />
      <section className="bg-paper-tex py-14 sm:py-20">
        <Container>
          <ul className="border-t border-line">
            {rows.map((r) => (
              <li key={r.name} className="grid gap-1 border-b border-line py-5 sm:grid-cols-[14rem_minmax(0,1fr)_6rem] sm:items-center">
                <span className="flex items-center gap-2.5 text-[15px] font-medium">
                  <span className={cn("h-2 w-2 rounded-full", r.ok ? "bg-emerald-600" : "bg-crimson-600")} />
                  {r.name}
                </span>
                <span className="text-[14px] text-ink-600">{r.detail}</span>
                <span className="tnum font-mono text-[12px] text-ink-500 sm:text-right">{r.latency !== null ? `${r.latency} ms` : "—"}</span>
              </li>
            ))}
          </ul>
          {worker.ok ? (
            <dl className="tnum mt-10 grid grid-cols-2 gap-6 font-mono text-[12px] text-ink-600 sm:grid-cols-4">
              <div>
                <dt className="text-ink-500">Models</dt>
                <dd>{worker.health.models.map((m) => m.id).join(", ")}</dd>
              </div>
              <div>
                <dt className="text-ink-500">Max length</dt>
                <dd>{Math.round(worker.health.max_duration_seconds / 60)} min</dd>
              </div>
              <div>
                <dt className="text-ink-500">Max upload</dt>
                <dd>{worker.health.max_upload_mb} MB</dd>
              </div>
              <div>
                <dt className="text-ink-500">URL import</dt>
                <dd>{worker.health.ytdlp ? "enabled" : "disabled"}</dd>
              </div>
            </dl>
          ) : (
            <p className="mt-8 max-w-xl text-[14px] text-ink-600">
              The worker is a separate Python service. Start it with <code className="font-mono">docker-compose up</code> or <code className="font-mono">worker/scripts/dev.sh start</code>, then set <code className="font-mono">WORKER_URL</code>.
            </p>
          )}
        </Container>
      </section>
    </>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cn } from "@/lib/shared";

type Status = { ok: boolean; database: boolean; worker: { ok: boolean; device?: string; queue?: string } };

export function StatusPill({ className }: { className?: string }) {
  const [status, setStatus] = useState<Status | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch("/api/status", { cache: "no-store" });
        const json = (await res.json()) as Status;
        if (alive) setStatus(json);
      } catch {
        if (alive) setStatus({ ok: false, database: false, worker: { ok: false } });
      }
    };
    load();
    const id = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const tone = !status ? "idle" : status.database && status.worker.ok ? "ok" : status.database ? "warn" : "bad";
  const label = !status
    ? "Checking status"
    : tone === "ok"
      ? `All systems normal · ${status.worker.device ?? "cpu"}`
      : tone === "warn"
        ? "Audio worker offline"
        : "Degraded";

  return (
    <Link href="/status" className={cn("inline-flex h-7 items-center gap-2 rounded-full border border-line-dark-strong px-2.5 text-[11.5px] text-cream-100/75 transition-colors hover:bg-white/[0.05]", className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", tone === "ok" && "bg-emerald-400", tone === "warn" && "bg-amber-400", tone === "bad" && "bg-[#f07272]", tone === "idle" && "bg-cream-100/30")} />
      {label}
    </Link>
  );
}

"use client";

import { BookOpen } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { getHealth, type Health } from "@/lib/worker-client";
import { cn } from "@/lib/shared";
import { LogoMark } from "../icons";
import { Dot, Tip } from "../kit";
import { UserMenu } from "./user-menu";

export function useWorkerHealth(intervalMs = 15000) {
  const [health, setHealth] = useState<Health | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const h = await getHealth();
      if (alive) setHealth(h);
    };
    void load();
    const id = setInterval(load, intervalMs);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [intervalMs]);
  return health;
}

export function WorkerPill({ health }: { health: Health | null | undefined }) {
  const label = health === undefined ? "Checking worker" : health ? `${health.device.toUpperCase()} · ${health.queue === "redis" ? "RQ" : "local"}${health.queued ? ` · ${health.queued}` : ""}` : "Worker offline";
  return (
    <Tip label={health ? `Worker v${health.version} · yt-dlp ${health.ytdlp ? "on" : "off"} · STT ${health.stt ? "on" : "off"} · lyrics ${health.lyrics ? "on" : "off"}` : "Start it: docker compose up"}>
      <Link href="/status" className="hidden h-7 items-center gap-2 rounded-full border border-line-dark px-2.5 text-[11.5px] text-cream-100/70 transition-colors hover:bg-white/[0.05] sm:inline-flex">
        <Dot tone={health === undefined ? "idle" : health ? "ok" : "warn"} />
        <span className="tnum">{label}</span>
      </Link>
    </Tip>
  );
}

export function AppTopBar({ active, health, center, right }: { active: "workspace" | "studio"; health: Health | null | undefined; center?: ReactNode; right?: ReactNode }) {
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line-dark bg-ink-950 px-2.5 sm:gap-3 sm:px-4">
      <Link href="/" className="flex items-center gap-2 rounded-md px-1 text-[14px] font-semibold" aria-label="Lyrista home">
        <LogoMark className="h-4 w-4" />
        <span className="hidden md:inline">Lyrista</span>
      </Link>
      <nav aria-label="App" className="flex h-8 items-center rounded-control border border-line-dark p-0.5">
        {(["workspace", "studio"] as const).map((k) => (
          <Link
            key={k}
            href={`/${k}`}
            aria-current={active === k ? "page" : undefined}
            className={cn("flex h-full items-center rounded-[6px] px-2.5 text-[12.5px] capitalize transition-colors", active === k ? "bg-white/[0.09] text-cream-50" : "text-cream-100/55 hover:text-cream-100")}
          >
            {k}
          </Link>
        ))}
      </nav>
      <div className="flex min-w-0 flex-1 items-center gap-2">{center}</div>
      {right}
      <WorkerPill health={health} />
      <Tip label="Docs">
        <Link href="/docs" aria-label="Docs" className="grid h-8 w-8 place-items-center rounded-control text-cream-100/70 hover:bg-white/[0.06] hover:text-cream-50">
          <BookOpen className="h-4 w-4" />
        </Link>
      </Tip>
      <UserMenu />
    </header>
  );
}

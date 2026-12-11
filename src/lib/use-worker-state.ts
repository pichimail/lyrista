"use client";

/* Worker supervisor state hook. Polls /api/worker-status, which self-heals the worker. */

import { useEffect, useState } from "react";

export type WorkerState = "online" | "starting" | "bootstrap" | "error" | "disabled" | "unknown";
export type Sup = { state: WorkerState; detail: string; pid: number | null; log: string[] };
export type Health = {
  ok: boolean;
  version: string;
  queue: "redis" | "inprocess";
  queued: number;
  device: "cpu" | "cuda";
  default_model: string;
  models: { id: string; label: string; stems: string[] }[];
  ytdlp: boolean;
  js_runtime?: boolean;
  stt?: boolean;
  lyrics?: boolean;
  max_duration_seconds: number;
  max_upload_mb: number;
};

export function useWorkerState(intervalMs = 5000) {
  const [state, setState] = useState<Sup | null>(null);
  const [health, setHealth] = useState<Health | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch("/api/worker-status", { cache: "no-store" });
        const j = (await res.json()) as { state: WorkerState; detail: string; pid: number | null; log: string[]; health: Health | null };
        if (!alive) return;
        setState({ state: j.state, detail: j.detail, pid: j.pid ?? null, log: j.log ?? [] });
        setHealth(j.health);
      } catch {
        /* keep last state */
      }
    };
    void load();
    const id = setInterval(load, intervalMs);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [intervalMs]);

  return { state, health, online: Boolean(state?.state === 'online'), starting: state?.state === "starting" || state?.state === "bootstrap", offline: state?.state === "error" || state?.state === "disabled" };
}

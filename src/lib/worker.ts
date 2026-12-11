/* Server-side access to the Python audio worker. */

import { browserPreview } from "@/lib/preview-mode";

export const WORKER_URL = (process.env.WORKER_URL ?? "http://127.0.0.1:8000").replace(/\/+$/, "");

export type WorkerHealth = {
  ok: boolean;
  version: string;
  queue: "redis" | "inprocess";
  queued: number;
  device: "cpu" | "cuda";
  default_model: string;
  models: { id: string; label: string; stems: string[] }[];
  ytdlp: boolean;
  concurrency?: number;
  max_duration_seconds: number;
  max_upload_mb: number;
  ffmpeg: boolean;
};

export type WorkerProbe = { ok: true; latency: number; health: WorkerHealth } | { ok: false; latency: null; error: string };

export async function probeWorker(timeoutMs = 3000): Promise<WorkerProbe> {
  if (browserPreview) return { ok: false, latency: null, error: "Local CPU worker required" };
  const started = Date.now();
  try {
    const res = await fetch(`${WORKER_URL}/health`, { signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
    if (!res.ok) return { ok: false, latency: null, error: `HTTP ${res.status}` };
    return { ok: true, latency: Date.now() - started, health: (await res.json()) as WorkerHealth };
  } catch (error) {
    return { ok: false, latency: null, error: error instanceof Error && error.name === "TimeoutError" ? "Timed out" : "Unreachable" };
  }
}

/* Worker supervisor.

   The audio worker is a separate Python process. Nothing in `next start` starts it, so a
   fresh deployment always reported "Worker offline". This supervisor makes the web app
   self-healing: it probes the worker, and if it is down it bootstraps the Python environment
   (venv + pinned deps) and spawns uvicorn, then waits for /health.

   State is cached for the life of the server process and mirrored to DATA_DIR/worker-state.json
   so /api/status can report real, honest progress. */

import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import path from "node:path";
import { browserPreview } from "@/lib/preview-mode";

export const WORKER_URL = (process.env.WORKER_URL ?? "http://127.0.0.1:8000").replace(/\/+$/, "");
export const WORKER_PORT = Number(new URL(WORKER_URL).port || 8000);
const APP_ROOT = process.cwd();
const WORKER_ROOT = path.join(APP_ROOT, "worker");
/* Keep the venv OUTSIDE the project tree: a bundler-visible symlink inside the project breaks
   Turbopack's tracer. Resolved from env so the path is opaque at build time. */
const VENV = process.env.WORKER_VENV ?? path.join(process.env.HOME ?? "/tmp", ".lyrista-worker-venv");
const DENO = process.env.YTDLP_JS_RUNTIME ?? "/tmp/deno/deno";
const PY = path.join(VENV, "bin", "python");
const STATE_FILE = path.join(process.env.DATA_DIR ?? path.join(APP_ROOT, "worker", "data"), "worker-state.json");

export type WorkerState = "online" | "starting" | "bootstrap" | "error" | "disabled" | "unknown";
export type SupervisorStatus = {
  state: WorkerState;
  detail: string;
  startedAt: number | null;
  readyAt: number | null;
  logTail: string[];
  pid: number | null;
  autostart: boolean;
  venvReady: boolean;
};

type Internal = SupervisorStatus & { child: ChildProcess | null; promise: Promise<SupervisorStatus> | null; kicking?: boolean };

const g = globalThis as typeof globalThis & { __lyristaSupervisor?: Internal };

function status(): Internal {
  if (!g.__lyristaSupervisor) {
    g.__lyristaSupervisor = {
      state: "unknown",
      detail: "Not probed yet",
      startedAt: null,
      readyAt: null,
      logTail: [],
      pid: null,
      autostart: (process.env.WORKER_AUTOSTART ?? "false") !== "false",
      venvReady: existsSync(PY),
      child: null,
      promise: null,
    };
    try {
      if (existsSync(STATE_FILE)) {
        const saved = JSON.parse(readFileSync(STATE_FILE, "utf8")) as Partial<SupervisorStatus>;
        Object.assign(g.__lyristaSupervisor, { ...saved, child: null, promise: null });
      }
    } catch {
      /* ignore unreadable state */
    }
  }
  return g.__lyristaSupervisor;
}

function persist() {
  try {
    const { child: _c, promise: _p, ...rest } = status();
    mkdirSync(path.dirname(STATE_FILE), { recursive: true });
    writeFileSync(STATE_FILE, JSON.stringify(rest, null, 1));
  } catch {
    /* best effort */
  }
}

function log(line: string) {
  const s = status();
  s.logTail = [...s.logTail.slice(-40), `${new Date().toISOString().slice(11, 19)} ${line}`];
  persist();
}

export function getStatus(): SupervisorStatus {
  return { ...status(), logTail: [...status().logTail, ...readWorkerLog(6).slice(-6)] };
}

/** Last lines of the worker's own log file (falls back to the supervisor log). */
function readWorkerLog(lines = 8): string[] {
  try {
    const p = path.join(dataDir(), "worker.log");
    if (!existsSync(p)) return [];
    return readFileSync(p, "utf8").split("\n").filter(Boolean).slice(-lines);
  } catch {
    return [];
  }
}

/** Quick TCP-level reachability check. */
async function reachable(timeoutMs = 1200): Promise<boolean> {
  try {
    const res = await fetch(`${WORKER_URL}/health`, { signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
    return res.ok;
  } catch {
    return false;
  }
}

async function waitForHealth(attempts: number, delayMs: number): Promise<boolean> {
  for (let i = 0; i < attempts; i++) {
    if (await reachable(1500)) return true;
    await new Promise((r) => setTimeout(r, delayMs));
  }
  return false;
}

/** Create the venv and install the pinned worker deps. Progress streams into logTail. */
async function bootstrapVenv(): Promise<void> {
  const s = status();
  s.state = "bootstrap";
  s.detail = "Preparing Python environment";
  s.venvReady = false;
  persist();

  const run = (cmd: string, args: string[], timeoutMs: number, label: string): Promise<void> =>
    new Promise((resolve, reject) => {
      log(`${label}…`);
      const child = spawn(cmd, args, {
        cwd: WORKER_ROOT,
        env: { ...process.env, PATH: `${process.env.HOME}/.local/bin:${process.env.PATH ?? ""}` },
      });
      let tail = "";
      const pump = (d: Buffer) => {
        tail += String(d);
        const lines = tail.split("\n").filter(Boolean);
        if (lines.length) {
          log(`${label}: ${lines[lines.length - 1].trim().slice(0, 100)}`);
          tail = lines[lines.length - 1];
        }
      };
      child.stdout?.on("data", pump);
      child.stderr?.on("data", pump);
      const t = setTimeout(() => {
        child.kill("SIGKILL");
        reject(new Error(`${label} timed out`));
      }, timeoutMs);
      child.on("error", (e) => {
        clearTimeout(t);
        reject(e);
      });
      child.on("exit", (code) => {
        clearTimeout(t);
        if (code === 0) {
          log(`${label} done`);
          resolve();
        } else reject(new Error(`${label} exited ${code}`));
      });
    });

  const uvBin = path.join(process.env.HOME ?? "/root", ".local", "bin", "uv");
  const useUv = existsSync(uvBin);

  // 1. uv — fast resolver for the torch CPU wheels
  if (!useUv) {
    try {
      await run("/bin/bash", ["-lc", "python3 -m pip install --user --quiet --break-system-packages uv || python3 -m pip install --user --quiet uv"], 240_000, "installing uv");
    } catch {
      log("uv unavailable — falling back to pip");
    }
  }

  const haveUv = existsSync(uvBin);

  // 2. venv (Python 3.10 so Basic Pitch uses the light TFLite runtime)
  if (haveUv) await run(uvBin, ["venv", VENV, "--python", "3.10"], 180_000, "creating venv");
  else await run("/bin/bash", ["-lc", `python3 -m venv "${VENV}"`], 180_000, "creating venv");
  if (!existsSync(PY)) throw new Error("venv was not created");

  // 3. torch CPU wheels, then the pinned worker deps
  if (haveUv)
    await run(uvBin, ["pip", "install", "--python", PY, "-q", "--index-strategy", "unsafe-best-match", "--extra-index-url", "https://download.pytorch.org/whl/cpu", "torch==2.3.1+cpu", "torchaudio==2.3.1+cpu"], 900_000, "installing torch (CPU)");
  else
    await run(PY, ["-m", "pip", "install", "-q", "--index-url", "https://download.pytorch.org/whl/cpu", "torch==2.3.1+cpu", "torchaudio==2.3.1+cpu"], 900_000, "installing torch (CPU)");

  if (haveUv) await run(uvBin, ["pip", "install", "--python", PY, "-q", "-r", path.join(WORKER_ROOT, "requirements.txt")], 900_000, "installing worker deps");
  else await run(PY, ["-m", "pip", "install", "-q", "-r", path.join(WORKER_ROOT, "requirements.txt")], 900_000, "installing worker deps");

  s.venvReady = existsSync(PY);
  if (!s.venvReady) throw new Error("worker deps missing after bootstrap");
  s.detail = "Python environment ready";
  persist();
}

/** Spawn uvicorn and wait for /health. */
async function spawnWorker(): Promise<void> {
  const s = status();
  s.state = "starting";
  s.detail = "Starting audio worker";
  s.startedAt = Date.now();
  s.readyAt = null;
  persist();
  log(`spawning uvicorn on port ${WORKER_PORT}`);

  // Log to a FILE, never a Node pipe: model progress writes to fd 1 at the OS level, and a
  // detached pipe would raise BrokenPipeError inside the transcription. A file is always valid.
  const logFile = path.join(dataDir(), "worker.log");
  mkdirSync(path.dirname(logFile), { recursive: true });
  // openSync gives a real fd, which is what spawn's stdio requires (a WriteStream object is rejected)
  const fd = openSync(logFile, "a");
  log(`logging to ${logFile}`);

  const child = spawn(PY, ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", String(WORKER_PORT)], {
    cwd: WORKER_ROOT,
    env: {
      ...process.env,
      DATA_DIR: dataDir(),
      ENABLE_YTDLP: "false",
      DEVICE: "cpu",
      DEMUCS_DEFAULT_MODEL: process.env.DEMUCS_DEFAULT_MODEL ?? "htdemucs",
      YTDLP_JS_RUNTIME: DENO,
      PYTHONUNBUFFERED: "1",
      OMP_NUM_THREADS: String(Math.max(1, cpus().length)),
      MKL_NUM_THREADS: String(Math.max(1, cpus().length)),
    },
    stdio: ["ignore", fd, fd],
  });
  s.child = child;
  s.pid = child.pid ?? null;
  child.stdout?.on("data", (d) => log(String(d).split("\n").filter(Boolean).slice(-1)[0]?.slice(0, 120) ?? ""));
  child.stderr?.on("data", (d) => log(String(d).split("\n").filter(Boolean).slice(-1)[0]?.slice(0, 120) ?? ""));
  child.on("exit", (code) => {
    log(`worker exited with code ${code}`);
    const st = status();
    if (st.state === "online") st.state = "error";
    st.detail = `Worker exited (code ${code}). ${st.detail}`;
    st.pid = null;
    st.child = null;
    persist();
  });
  persist();

  const ok = await waitForHealth(120, 500); // up to 60s
  if (ok) {
    s.state = "online";
    s.detail = "Audio worker online";
    s.readyAt = Date.now();
    log("worker healthy");
  } else {
    s.state = "error";
    s.detail = "Worker started but never answered /health — see log";
  }
  persist();
}

/**
 * Ensure the worker is reachable. Safe to call on every request: it returns immediately when
 * online, and starts at most one bootstrap/spawn sequence per server process.
 */
export async function ensureWorker(): Promise<SupervisorStatus> {
  const s = status();
  if (browserPreview) return { ...s, autostart: false, state: "disabled", detail: "Browser preview — local CPU worker required" };

  if (await reachable()) {
    // A live worker means a persisted "online + pid" record is stale by definition: we hold no
    // child handle for a worker we didn't spawn, so clear the pid to avoid claiming ownership.
    if (s.state !== "online" || s.pid !== null) {
      s.state = "online";
      s.detail = "Audio worker online";
      s.readyAt = Date.now();
      s.pid = null;
      persist();
    }
    return { ...s };
  }

  if ((process.env.WORKER_AUTOSTART ?? "false") === "false") {
    s.autostart = false;
    s.state = "disabled";
    s.detail = "Configured worker unavailable; start the local worker.";
    return { ...s };
  }

  // Worker isn't reachable. If we previously said online, that's stale — flip to restarting.
  if (s.state === "online") {
    s.state = "starting";
    s.detail = "Audio worker unreachable — restarting";
    persist();
  }

  if (s.child && !s.child.killed) return { ...s }; // spawn in progress
  if (s.kicking) return { ...s }; // bootstrap in progress — never block the caller

  // Fire and forget: the caller gets the current state immediately and the UI shows progress.
  s.kicking = true;
  const cold = !existsSync(PY);
  s.state = cold ? "bootstrap" : "starting";
  s.detail = cold ? "Preparing Python environment" : "Starting audio worker";
  persist();

  void (async () => {
    try {
      if (!existsSync(PY)) await bootstrapVenv();
      await spawnWorker();
    } catch (e) {
      const st = status();
      st.state = "error";
      st.detail = e instanceof Error ? e.message.slice(0, 240) : "Unknown bootstrap failure";
      st.venvReady = existsSync(PY);
      log(`bootstrap failed: ${st.detail}`);
      persist();
    } finally {
      const st = status();
      st.kicking = false;
      st.child = null;
      st.pid = null;
      persist();
    }
  })();

  return { ...s };
}

/** Stop the spawned worker (used by tests / shutdown). */
export function stopWorker() {
  const s = status();
  s.kicking = false;
  if (s.child && !s.child.killed) s.child.kill("SIGTERM");
  s.child = null;
  s.pid = null;
  s.state = "unknown";
  s.detail = "Stopped";
  persist();
}

/** Where the demo fixtures and job data live — used by /api/status. */
export const dataDir = () => process.env.DATA_DIR ?? path.join(APP_ROOT, "worker", "data");
export const ffmpegHint = () => "ffmpeg is resolved from FFMPEG_BIN, then PATH, then the imageio-ffmpeg binary.";

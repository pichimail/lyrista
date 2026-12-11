/* Same-origin streaming proxy to the Python worker.

   P0 security + reliability:
   - Lazily boots the worker (bootstrap venv + spawn uvicorn) instead of reporting "offline" forever.
   - Route allowlist: only documented worker endpoints can be reached through the proxy.
   - Job ownership: job-scoped reads, downloads, streams and deletions are authorised against the
     caller's session or guest identity, so a guessed job id returns 404. */
import type { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { browserPreview } from "@/lib/preview-mode";
import { apiKeys, guestJobs, userJobs } from "@/db/schema";
import { ensureGuestId, getCurrentUser, peekGuestId } from "@/lib/auth";
import { ensureWorker, WORKER_URL } from "@/lib/worker-supervisor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HOP = new Set(["connection", "keep-alive", "transfer-encoding", "upgrade", "proxy-connection", "te", "trailer", "host", "cookie", "content-length", "authorization"]);

/** Allowlist. Group 1 is the job id, when present. Anything unmatched is 404, never proxied. */
const ALLOWED: { method: string; re: RegExp; owner: "none" | "job" }[] = [
  { method: "GET", re: /^health$/, owner: "none" },
  { method: "GET", re: /^openapi\.json$/, owner: "none" },
  { method: "POST", re: /^jobs$/, owner: "none" },
  { method: "GET", re: /^jobs\/([a-f0-9]{12})$/, owner: "job" },
  { method: "GET", re: /^jobs\/([a-f0-9]{12})\/events$/, owner: "job" },
  { method: "POST", re: /^jobs\/([a-f0-9]{12})\/(retry|duplicate)$/, owner: "job" },
  { method: "DELETE", re: /^jobs\/([a-f0-9]{12})$/, owner: "job" },
  { method: "GET", re: /^jobs\/([a-f0-9]{12})\/stems\/([a-z_]{2,16})$/, owner: "job" },
  { method: "GET", re: /^jobs\/([a-f0-9]{12})\/mix$/, owner: "job" },
  { method: "GET", re: /^jobs\/([a-f0-9]{12})\/peaks\/([a-z_]{2,16})$/, owner: "job" },
  { method: "GET", re: /^jobs\/([a-f0-9]{12})\/beats$/, owner: "job" },
  { method: "GET", re: /^jobs\/([a-f0-9]{12})\/metadata$/, owner: "job" },
  { method: "GET", re: /^jobs\/([a-f0-9]{12})\/art$/, owner: "job" },
  { method: "GET", re: /^jobs\/([a-f0-9]{12})\/stt\/([a-z_]{2,16}\.(?:json|lrc))$/, owner: "job" },
  { method: "POST", re: /^jobs\/([a-f0-9]{12})\/stt$/, owner: "job" },
  { method: "GET", re: /^jobs\/([a-f0-9]{12})\/download\.zip$/, owner: "job" },
  { method: "POST", re: /^jobs\/([a-f0-9]{12})\/render$/, owner: "job" },
  { method: "GET", re: /^jobs\/([a-f0-9]{12})\/midi\/([a-z_]{2,16}\.mid)$/, owner: "job" },
  { method: "POST", re: /^midi$/, owner: "none" },
  { method: "POST", re: /^lyrics$/, owner: "none" },
  { method: "POST", re: /^convert$/, owner: "none" },
];

const notFound = () =>
  Response.json({ error: { code: "not_found", message: "No job with that id for this session. Jobs expire after 48 hours." } }, { status: 404 });

async function ownsJob(jobId: string, apiUserId?: number): Promise<boolean> {
  try {
    const user = await getCurrentUser();
    const owner = apiUserId ?? user?.id;
    if (owner !== undefined) {
      const [row] = await db
        .select({ id: userJobs.id })
        .from(userJobs)
        .where(and(eq(userJobs.userId, owner), eq(userJobs.jobId, jobId)))
        .limit(1);
      if (row) return true;
    }
    if (apiUserId !== undefined) return false;
    const guest = await peekGuestId();
    if (guest) {
      const [row] = await db
        .select({ id: guestJobs.id })
        .from(guestJobs)
        .where(and(eq(guestJobs.guestId, guest), eq(guestJobs.jobId, jobId)))
        .limit(1);
      if (row) return true;
    }
  } catch {
    return false; // if ownership cannot be established, deny
  }
  return false;
}

async function registerOwnership(jobId: string, meta?: { name?: string; model?: string }, apiUserId?: number) {
  {
    const user = await getCurrentUser();
    const owner = apiUserId ?? user?.id;
    if (owner !== undefined) {
      await db
        .insert(userJobs)
        .values({ userId: owner, jobId, name: (meta?.name ?? "Job").slice(0, 120), model: (meta?.model ?? "htdemucs").slice(0, 40) })
        .onConflictDoNothing();
      return;
    }
    const guest = await ensureGuestId();
    await db.insert(guestJobs).values({ guestId: guest, jobId }).onConflictDoNothing();
  }
}

async function forward(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  if (browserPreview) return Response.json({ error: { code: "WORKER_OFFLINE", message: "Browser preview: run the local CPU worker for AI stem separation and transcription." } }, { status: 503 });
  const { path } = await ctx.params;
  const joined = path.join("/");
  if (path.some((p) => p === ".." || p.includes("\\") || p.length > 64)) {
    return Response.json({ error: { code: "bad_path", message: "Invalid path." } }, { status: 400 });
  }

  const route = ALLOWED.find((r) => r.method === req.method && r.re.test(joined));
  if (!route) return Response.json({ error: { code: "not_found", message: "Unknown endpoint. See /docs/api for the allowlist." } }, { status: 404 });

  let apiUserId: number | undefined;
  const auth = req.headers.get("authorization");
  if (auth) {
    const key = /^Bearer (lyr_[A-Za-z0-9_-]{20,128})$/.exec(auth)?.[1];
    if (!key) return Response.json({error:{code:"unauthorized",message:"Invalid API key."}},{status:401});
    const [row] = await db.select({id:apiKeys.id,userId:apiKeys.userId}).from(apiKeys).where(eq(apiKeys.hash,createHash("sha256").update(key).digest("hex"))).limit(1);
    if (!row) return Response.json({error:{code:"unauthorized",message:"Invalid API key."}},{status:401});
    apiUserId=row.userId;
    await db.update(apiKeys).set({lastUsedAt:new Date()}).where(eq(apiKeys.id,row.id));
  }
  if (process.env.REQUIRE_API_KEY === "true" && !(["health","openapi.json"].includes(joined)) && apiUserId === undefined && !(await getCurrentUser())) return Response.json({error:{code:"unauthorized",message:"Account or API key required."}},{status:401});
  if (route.owner === "job") {
    const jobId = route.re.exec(joined)![1];
    if (!(await ownsJob(jobId, apiUserId))) return notFound();
  }

  // Prevent cross-site mutations and check body-scoped job IDs before forwarding.
  if (req.method !== "GET" && req.method !== "HEAD") {
    const origin = req.headers.get("origin");
    if (req.headers.get("sec-fetch-site") === "cross-site" || (origin && origin !== req.nextUrl.origin && origin !== process.env.NEXT_PUBLIC_SITE_URL)) {
      return Response.json({ error: { code: "forbidden", message: "Cross-site request refused." } }, { status: 403 });
    }
  }
  if (req.method === "POST" && joined === "lyrics") return Response.json({ error: { code: "LYRICS_DISABLED", message: "Online lyrics lookup is disabled in the local edition." } }, { status: 403 });
  if (req.method === "POST" && joined === "midi") {
    const body = await req.clone().json().catch(() => null);
    if (!body || typeof body.job_id !== "string" || !/^[a-f0-9]{12}$/.test(body.job_id) || !(await ownsJob(body.job_id, apiUserId))) return notFound();
  }
  if (apiUserId === undefined && req.method === "POST" && (joined === "jobs" || joined.endsWith("/duplicate"))) await ensureGuestId();
  // Self-heal: boots the Python worker when it is down. Returns immediately when online.
  const sup = await ensureWorker();
  if (sup.state !== "online") {
    return Response.json(
      {
        error: {
          code: sup.state === "starting" || sup.state === "bootstrap" ? "WORKER_STARTING" : "WORKER_OFFLINE",
          message:
            sup.state === "starting" || sup.state === "bootstrap"
              ? `Audio worker is starting (${sup.detail}). Retry in a moment.`
              : `Audio worker could not start: ${sup.detail}`,
          supervisor: { state: sup.state },
        },
      },
      { status: 503 },
    );
  }

  const target = `${WORKER_URL}/${joined}${req.nextUrl.search}`;
  const headers = new Headers();
  req.headers.forEach((value, key) => {
    if (!HOP.has(key.toLowerCase())) headers.set(key, value);
  });
  const init: RequestInit & { duplex?: "half" } = { method: req.method, headers, signal: req.signal, redirect: "manual", cache: "no-store" };
  if (req.method !== "GET" && req.method !== "HEAD") {
    init.body = req.body;
    init.duplex = "half";
  }

  let upstream: Response;
  try {
    upstream = await fetch(target, init);
  } catch {
    return Response.json({ error: { code: "WORKER_OFFLINE", message: "The audio worker stopped responding mid-request. It restarts automatically." } }, { status: 503 });
  }

  if ((joined === "jobs" || joined.endsWith("/duplicate")) && req.method === "POST" && upstream.ok) {
    let id: string | undefined;
    try {
      const body = (await upstream.clone().json()) as { id?: string; name?: string; model?: string };
      id = body.id;
      if (typeof id !== "string" || !/^[a-f0-9]{12}$/.test(id)) throw new Error("Invalid job response");
      await registerOwnership(id, { name: body.name, model: body.model }, apiUserId);
    } catch {
      if (id && /^[a-f0-9]{12}$/.test(id)) await fetch(`${WORKER_URL}/jobs/${id}`, { method: "DELETE", signal: AbortSignal.timeout(5000) }).catch(() => undefined);
      return Response.json({ error: { code: "ownership_failed", message: "Unable to save job ownership. Please retry." } }, { status: 503 });
    }
  }

  const out = new Headers();
  const encoded = upstream.headers.has("content-encoding");
  upstream.headers.forEach((value, key) => {
    const k = key.toLowerCase();
    if (k === "connection" || k === "keep-alive" || k === "transfer-encoding") return;
    if (encoded && (k === "content-encoding" || k === "content-length")) return;
    out.set(key, value);
  });
  if (out.get("content-type")?.includes("text/event-stream")) {
    out.set("Cache-Control", "no-cache, no-transform");
    out.set("X-Accel-Buffering", "no");
  }
  return new Response(upstream.body, { status: upstream.status, headers: out });
}

export const GET = forward;
export const POST = forward;
export const DELETE = forward;

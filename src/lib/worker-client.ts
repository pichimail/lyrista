/* Browser-side client for the worker, always through the same-origin proxy at /api/worker. */

export const API = "/api/worker";

export type Format = "wav" | "mp3" | "flac";
export type ModelInfo = { id: string; label: string; stems: string[] };
export type Health = {
  ok: boolean;
  version: string;
  queue: "redis" | "inprocess";
  queued: number;
  device: "cpu" | "cuda";
  default_model: string;
  models: ModelInfo[];
  formats?: Format[];
  ytdlp: boolean;
  js_runtime?: boolean;
  stt?: boolean;
  lyrics?: boolean;
  max_duration_seconds: number;
  max_upload_mb: number;
};
export type JobStatus = "queued" | "running" | "done" | "error" | "cancelled";
/** URL normalisation used by the picker: drops playlist/radio/share params, keeps one item. */
export function cleanUrl(raw: string): string {
  const t = raw.trim();
  if (!t) return "";
  try {
    const u = new URL(t);
    if (!["http:", "https:"].includes(u.protocol)) return "";
    const drop = ["list", "index", "start_radio", "pp", "si", "feature", "ref", "ref_src", "t", "fbclid", "gclid"];
    for (const k of [...u.searchParams.keys()]) if (drop.includes(k.toLowerCase()) || k.toLowerCase().startsWith("utm_")) u.searchParams.delete(k);
    if (/(^|\.)youtube\.com$/.test(u.hostname) && u.pathname === "/watch") {
      const v = u.searchParams.get("v");
      u.search = v ? `?v=${encodeURIComponent(v)}` : "";
    }
    return u.toString();
  } catch {
    return "";
  }
}

export const isDirectMedia = (url: string) => /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|wma|aiff|mp4|webm|mkv|mov)(\?|$)/i.test(url);

export type JobOptions = { shifts: number; overlap: number; two_stems: string | null; start: number | null; end: number | null };
export type JobResult = {
  duration: number;
  sample_rate: number;
  stems: string[];
  separation_seconds: number;
  total_seconds: number;
  bpm: number | null;
  key: string | null;
  key_confidence: number | null;
  beats?: number;
  lufs?: number | null;
  peak_db?: number | null;
};
export type MidiOptions = { onset: number; frame: number; min_note_ms: number; pitch_bends: boolean };
export type MidiMeta = { stem: string; notes: number; seconds: number; created_at: number; model: string; options?: MidiOptions };
export type Job = {
  id: string;
  name: string;
  model: string;
  options?: JobOptions;
  device: string;
  status: JobStatus;
  stage: string;
  progress: number;
  eta_seconds: number | null;
  detail: string | null;
  position: number;
  created_at: number;
  started_at: number | null;
  finished_at: number | null;
  error: string | null;
  error_code?: string | null;
  truncated?: boolean;
  source: { type: "upload" | "url"; filename?: string | null; url?: string | null };
  result: JobResult | null;
  midi: Record<string, MidiMeta>;
};

export class WorkerError extends Error {
  code: string;
  status: number;
  constructor(message: string, code: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function fail(res: Response): Promise<never> {
  let err: { code?: string; message?: string } | undefined;
  try {
    err = ((await res.json()) as { error?: { code?: string; message?: string } }).error;
  } catch {
    err = undefined;
  }
  throw new WorkerError(err?.message ?? `Worker responded ${res.status}`, err?.code ?? "http_error", res.status);
}

async function parse<T>(res: Response): Promise<T> {
  if (!res.ok) return fail(res);
  return (await res.json()) as T;
}

export async function getHealth(): Promise<Health | null> {
  try {
    const res = await fetch(`${API}/health`, { cache: "no-store" });
    return res.ok ? ((await res.json()) as Health) : null;
  } catch {
    return null;
  }
}

export const getJob = (id: string) => fetch(`${API}/jobs/${id}`, { cache: "no-store" }).then((r) => parse<Job>(r));

export type CreateInput = { file?: File; url?: string; model: string; name?: string; options?: Partial<JobOptions> };

/** XHR so we can report real upload progress. */
export function createJob(input: CreateInput, onProgress?: (fraction: number) => void): Promise<Job> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    if (input.file) form.append("file", input.file);
    if (input.url) form.append("url", input.url);
    form.append("model", input.model);
    if (input.name) form.append("name", input.name);
    for (const [key, value] of Object.entries(input.options ?? {})) if (value !== null && value !== undefined && value !== "") form.append(key, String(value));
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API}/jobs`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => {
      let body: { error?: { code?: string; message?: string } } & Partial<Job> = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* non-JSON */
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(body as Job);
      else reject(new WorkerError(body.error?.message ?? `Upload failed (${xhr.status})`, body.error?.code ?? "upload_failed", xhr.status));
    };
    xhr.onerror = () => reject(new WorkerError("Network error while uploading.", "network", 0));
    xhr.send(form);
  });
}

/** Server-sent events with polling fallback. Returns an unsubscribe function. */
export function subscribeJob(id: string, onUpdate: (job: Job) => void, onGone?: () => void): () => void {
  let closed = false;
  let poll: ReturnType<typeof setInterval> | null = null;
  const final = (j: Job) => j.status === "done" || j.status === "error" || j.status === "cancelled";
  const startPolling = () => {
    if (poll || closed) return;
    poll = setInterval(async () => {
      try {
        const job = await getJob(id);
        onUpdate(job);
        if (final(job) && poll) clearInterval(poll);
      } catch (e) {
        if (e instanceof WorkerError && e.status === 404) {
          if (poll) clearInterval(poll);
          onGone?.();
        }
      }
    }, 2000);
  };
  let es: EventSource | null = null;
  try {
    es = new EventSource(`${API}/jobs/${id}/events`);
    es.addEventListener("update", (e) => {
      const job = JSON.parse((e as MessageEvent<string>).data) as Job;
      onUpdate(job);
      if (final(job)) es?.close();
    });
    es.addEventListener("gone", () => {
      es?.close();
      onGone?.();
    });
    es.onerror = () => {
      es?.close();
      startPolling();
    };
  } catch {
    startPolling();
  }
  return () => {
    closed = true;
    es?.close();
    if (poll) clearInterval(poll);
  };
}

export const transcribe = (jobId: string, stem: string, options?: Partial<MidiOptions>) =>
  fetch(`${API}/midi`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ job_id: jobId, stem, ...options }) }).then((r) =>
    parse<MidiMeta & { url: string }>(r),
  );

export type RenderSpec = { stems: Record<string, number>; semitones: number; tempo: number; format: Format };

/** Server-side mix: chosen stems at their gains, optional pitch shift and tempo change. */
export async function renderMix(jobId: string, spec: RenderSpec): Promise<Blob> {
  const res = await fetch(`${API}/jobs/${jobId}/render`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(spec) });
  if (!res.ok) return fail(res);
  return res.blob();
}

export async function getBeats(id: string): Promise<number[]> {
  try {
    const res = await fetch(`${API}/jobs/${id}/beats`);
    return res.ok ? (((await res.json()) as { beats?: number[] }).beats ?? []) : [];
  } catch {
    return [];
  }
}

export const deleteJob = (id: string) => fetch(`${API}/jobs/${id}`, { method: "DELETE" }).then((r) => parse<{ ok: boolean; status: string }>(r));
export const retryJob = (id: string) => fetch(`${API}/jobs/${id}/retry`, { method: "POST" }).then((r) => parse<Job>(r));

export const stemUrl = (id: string, stem: string, format: Format = "mp3", download = false) => `${API}/jobs/${id}/stems/${stem}?format=${format}${download ? "&download=1" : ""}`;
export const mixUrl = (id: string) => `${API}/jobs/${id}/mix?format=mp3`;
export const peaksUrl = (id: string, name: string) => `${API}/jobs/${id}/peaks/${name}`;
export const midiFileUrl = (id: string, stem: string, download = false) => `${API}/jobs/${id}/midi/${stem}.mid${download ? "?download=1" : ""}`;
export const zipUrl = (id: string, format: Format, include: string) => `${API}/jobs/${id}/download.zip?format=${format}&include=${include}`;

export async function convertToMp3(wav: Blob, filename: string): Promise<Blob> {
  const form = new FormData();
  form.append("file", wav, filename);
  form.append("bitrate", "256k");
  const res = await fetch(`${API}/convert`, { method: "POST", body: form });
  if (!res.ok) return fail(res);
  return res.blob();
}


export type JobMetadata = {
  title: string | null; artist: string | null; album: string | null; date: string | null; genre: string | null;
  duration: number; bitrate: number; codec: string | null; sample_rate: number; has_cover: boolean;
};
export const metadataUrl = (id: string) => `${API}/jobs/${id}/metadata`;
export const artUrl = (id: string) => `${API}/jobs/${id}/art`;
export type LyricsRecord = { id: number | null; title: string | null; artist: string | null; album: string | null; duration: number | null; instrumental: boolean; plain: string | null; synced: string | null; source: string };
export async function lookupLyrics(input: { job_id?: string; artist?: string; title?: string; q?: string; duration?: number }, endpoint?: string) {
  if (endpoint) {
    const base = endpoint.replace(/\/$/, "");
    const params = new URLSearchParams();
    if (input.artist) params.set("artist_name", input.artist);
    if (input.title) params.set("track_name", input.title);
    if (input.duration) params.set("duration", String(Math.round(input.duration)));
    if (input.q) params.set("q", input.q);
    const res = await fetch(`${base}/search?${params.toString()}`, { cache: "no-store" });
    if (!res.ok) throw new WorkerError(`Custom lyrics endpoint responded ${res.status}`, "lyrics_failed", res.status);
    const list = (await res.json()) as Record<string, unknown>[];
    const first = list.find((r) => r.plainLyrics || r.syncedLyrics);
    if (!first) throw new WorkerError("No lyrics at the custom endpoint.", "no_lyrics", 404);
    return { id: first.id as number, title: first.trackName as string, artist: first.artistName as string, album: (first.albumName as string) ?? null, duration: (first.duration as number) ?? null, instrumental: Boolean(first.instrumental), plain: (first.plainLyrics as string) ?? null, synced: (first.syncedLyrics as string) ?? null, source: base } as LyricsRecord;
  }
  const res = await fetch(`${API}/lyrics`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
  return parse<{ data: LyricsRecord }>(res).then((r) => r.data);
}

export type SttResult = { stem: string; language: string; segments: number; words: number; seconds: number; files: { json: string; lrc: string } };
export const runStt = (jobId: string, stem: string | null, model = "tiny", language?: string) =>
  fetch(`${API}/jobs/${jobId}/stt`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ stem, model, language }) }).then((r) => parse<SttResult>(r));
export const sttUrl = (jobId: string, name: string) => `${API}/jobs/${jobId}/stt/${name}`;
export type SttData = { model: string; language: string; seconds: number; segments: { start: number; end: number; text: string; words: { word: string; start: number; end: number; p: number }[] }[]; words: { word: string; start: number; end: number; p: number }[] };
export async function fetchStt(jobId: string, stem: string): Promise<SttData> {
  const res = await fetch(sttUrl(jobId, `${stem}.json`));
  return parse<SttData>(res);
}

/* Browser-side client for the worker, always through the same-origin proxy at /api/worker. */

export const API = "/api/worker";
export const DEMO_ID = "demo-local-01";
const DEMO_JOB: Job = { id: DEMO_ID, name: "Lyrista Session 01 · demo", model: "Synthesized demo", device: "cpu", status: "done", stage: "done", progress: 1, eta_seconds: null, detail: null, position: 0, created_at: 0, started_at: null, finished_at: null, error: null, source: {type:"upload",filename:"mix.wav"}, result:{duration:30,sample_rate:44100,stems:["vocals","drums","bass","other"],separation_seconds:0,total_seconds:0,bpm:120,key:"C major",key_confidence:null}, midi:{bass:{stem:"bass",notes:60,seconds:0,created_at:0,model:"Authored"},vocals:{stem:"vocals",notes:30,seconds:0,created_at:0,model:"Authored"}} };

export type ModelInfo = { id: string; label: string; stems: string[] };
export type Health = {
  ok: boolean;
  version: string;
  queue: "redis" | "inprocess";
  queued: number;
  device: "cpu" | "cuda";
  default_model: string;
  models: ModelInfo[];
  ytdlp: boolean;
  max_duration_seconds: number;
  max_upload_mb: number;
};
export type JobStatus = "queued" | "running" | "done" | "error" | "cancelled";
export type JobResult = {
  duration: number;
  sample_rate: number;
  stems: string[];
  separation_seconds: number;
  total_seconds: number;
  bpm: number | null;
  key: string | null;
  key_confidence: number | null;
};
export type MidiMeta = { stem: string; notes: number; seconds: number; created_at: number; model: string };
export type Job = {
  id: string;
  options?: { shifts: number; overlap: number; two_stems: string | null };
  name: string;
  model: string;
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

async function parse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  if (!res.ok) {
    const err = (body as { error?: { code?: string; message?: string } } | null)?.error;
    throw new WorkerError(err?.message ?? `Worker responded ${res.status}`, err?.code ?? "http_error", res.status);
  }
  return body as T;
}

export async function getHealth(): Promise<Health | null> {
  try {
    const res = await fetch(`${API}/health`, { cache: "no-store" });
    return res.ok ? ((await res.json()) as Health) : null;
  } catch {
    return null;
  }
}

export const getJob = (id: string): Promise<Job> => id === DEMO_ID ? Promise.resolve(DEMO_JOB) : fetch(`${API}/jobs/${id}`, { cache: "no-store" }).then((r) => parse<Job>(r));

/** XHR so we can report real upload progress. */
export function createJob(input: { file?: File; url?: string; model: string; name?: string; shifts?: number; overlap?: number; twoStems?: string; start?: number; end?: number }, onProgress?: (fraction: number) => void): Promise<Job> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    if (input.file) form.append("file", input.file);
    if (input.url) form.append("url", input.url);
    form.append("model", input.model);
    if (input.shifts !== undefined) form.append("shifts", String(input.shifts));
    if (input.overlap !== undefined) form.append("overlap", String(input.overlap));
    if (input.twoStems) form.append("two_stems", input.twoStems);
    if (input.name) form.append("name", input.name);
    if (input.start !== undefined) form.append("start", String(input.start));
    if (input.end !== undefined) form.append("end", String(input.end));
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

export const transcribe = (jobId: string, stem: string, opts?: { onset: number; frame: number; minLen: number }) =>
  (jobId === DEMO_ID ? Promise.reject(new WorkerError("Demo MIDI is authored; import your own track for AI transcription.", "demo", 400)) : fetch(`${API}/midi`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(opts ? { job_id: jobId, stem, onset: opts.onset, frame: opts.frame, min_note_ms: opts.minLen } : { job_id: jobId, stem }),
  }).then((r) =>
    parse<MidiMeta & { url: string }>(r),
  ));

export const deleteJob = (id: string) => id === DEMO_ID ? Promise.resolve({ok:true,status:"deleted"}) : fetch(`${API}/jobs/${id}`, { method: "DELETE" }).then((r) => parse<{ ok: boolean; status: string }>(r));
export const retryJob = (id: string) => fetch(`${API}/jobs/${id}/retry`, { method: "POST" }).then((r) => parse<Job>(r));

export const stemUrl = (id: string, stem: string, format: "wav" | "mp3" = "mp3", download = false) =>
  id === DEMO_ID ? `/demo/${stem}.${format}` : `${API}/jobs/${id}/${stem === "mix" ? "mix" : `stems/${stem}`}?format=${format}${download ? "&download=1" : ""}`;
export const peaksUrl = (id: string, name: string) => id === DEMO_ID ? `/demo/${name}.peaks.json` : `${API}/jobs/${id}/peaks/${name}`;
export const midiFileUrl = (id: string, stem: string, download = false) => id === DEMO_ID ? `/demo/${stem}.mid` : `${API}/jobs/${id}/midi/${stem}.mid${download ? "?download=1" : ""}`;
export const zipUrl = (id: string, format: "wav" | "mp3", include: string, stems?: string[]) =>
  id === DEMO_ID ? `/demo/${include === "midi" ? "midi" : include.includes("midi") ? "all-" + format : "stems-" + format}.zip` : `${API}/jobs/${id}/download.zip?format=${format}&include=${include}${stems?.length ? `&stems=${stems.map(encodeURIComponent).join(",")}` : ""}`;

export type LyricWord = { w: string; start: number; end: number; p: number };
export type LyricsResult = {
  text: string;
  language: string;
  duration?: number;
  segments: { start: number; end: number; text: string; words?: LyricWord[] }[];
};

/** Real STT alignment on the worker (faster-whisper). Runs on the full mix or one stem. */
export async function transcribeLyrics(jobId: string, stem?: string): Promise<LyricsResult> {
  if(jobId===DEMO_ID) throw new WorkerError("The synthesized demo has no sung lyrics.","demo",400);
  const started = await fetch(`${API}/jobs/${jobId}/stt`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({stem:stem??null,model:"tiny"})}).then(r=>parse<{stem:string}>(r));
  const data=await fetch(`${API}/jobs/${jobId}/stt/${started.stem}.json`).then(r=>parse<{language:string;segments:{start:number;end:number;text:string;words?:{word:string;start:number;end:number;p:number}[]}[]}>(r));
  return {language:data.language,text:data.segments.map(s=>s.text).join(" "),segments:data.segments.map(s=>({...s,words:s.words?.map(w=>({w:w.word,start:w.start,end:w.end,p:w.p}))}))};
}

export type MetadataResult = {
  title?: string;
  artist?: string;
  album?: string;
  date?: string;
  genre?: string;
  lyrics?: string;
  pictures: { mime: string; dataBase64: string }[];
};

export async function readMetadata(jobId:string): Promise<MetadataResult> {
  if(jobId===DEMO_ID) return {title:"Lyrista Session 01",artist:"Original synthesized demo",pictures:[]};
  const meta=await fetch(`${API}/jobs/${jobId}/metadata`).then(r=>parse<Omit<MetadataResult,"pictures"> & {has_cover:boolean}>(r));
  const pictures:MetadataResult["pictures"]=[];
  if(meta.has_cover){const r=await fetch(`${API}/jobs/${jobId}/art`);if(r.ok){const blob=await r.blob();if(blob.size<=5*1024*1024){const data=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.onerror=reject;reader.readAsDataURL(blob);});pictures.push({mime:"image/jpeg",dataBase64:data});}}}
  return {...meta,pictures};
}

export async function convertToMp3(wav: Blob, filename: string, bitrate = 256): Promise<Blob> {
  const form = new FormData();
  form.append("file", wav, filename);
  form.append("bitrate", `${bitrate}k`);
  const res = await fetch(`${API}/convert`, { method: "POST", body: form });
  if (!res.ok) await parse(res);
  return res.blob();
}

export const duplicateJob = (id:string) => fetch(`${API}/jobs/${id}/duplicate`,{method:"POST"}).then(r=>parse<Job>(r));
export async function renderMix(id:string, spec:{stems:Record<string,number>;semitones:number;tempo:number;format:"wav"|"mp3"|"flac"}):Promise<Blob>{const r=await fetch(`${API}/jobs/${id}/render`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(spec)});if(!r.ok)await parse(r);return r.blob();}
export async function getBeats(id:string):Promise<number[]>{if(id===DEMO_ID)return Array.from({length:60},(_,i)=>i*.5);const r=await fetch(`${API}/jobs/${id}/beats`);return r.ok?((await r.json()) as {beats:number[]}).beats:[];}

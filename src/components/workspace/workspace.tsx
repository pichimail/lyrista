"use client";

import {
  AlertTriangle,
  AudioLines,
  Blend,
  Brain,
  Check,
  Download,
  EyeOff,
  FileAudio,
  Activity,
  Keyboard,
  Link2,
  ListMusic,
  Loader2,
  MoreHorizontal,
  Pause,
  Pencil,
  Piano,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Settings2,
  SlidersHorizontal,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";
import { Group, Panel, Separator } from "react-resizable-panels";
import { colorFor, downloadBlob, fetchMidi, safeFilename, type MidiNote } from "@/lib/audio";
import { cn, formatEta, formatTime } from "@/lib/shared";
import {
  createJob,
  deleteJob,
  getBeats,
  getJob,
  midiFileUrl,
  mixUrl,
  peaksUrl,
  renderMix,
  retryJob,
  stemUrl,
  subscribeJob,
  transcribe,
  WorkerError,
  zipUrl,
  cleanUrl,
  isDirectMedia,
  type Format,
  type Job,
} from "@/lib/worker-client";
import { PianoRoll } from "../audio/piano-roll";
import { VisualizerPanel, type VizSource } from "@/components/audio/visualizer";
import { Modal as BigModal } from "../kit";
import { StemPlayer } from "../audio/stem-player";
import { Waveform } from "../audio/waveform";
import { AppTopBar, useWorkerHealth } from "../app/top-bar";
import {
  AppButton,
  ContextActions,
  Dot,
  IconButton,
  Kbd,
  Menu,
  Modal,
  Param,
  Pop,
  Progress,
  Segmented,
  Select,
  Slider,
  Stepper,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Tip,
  Toggle,
  type MenuAction,
} from "../kit";
import { MIDI_DEFAULTS, useWorkspace, type Tab } from "./store";
import { useSettings } from "@/lib/settings";
import { useWorkerState } from "@/lib/use-worker-state";
import { DEMO_JOB_ID, demoMidiUrl, demoStemUrl, loadDemoAssets, seedDemoJob } from "@/lib/demo-tracks";
import { MediaPanel } from "./media-panel";

const STEMS4 = ["vocals", "drums", "bass", "other"];
const FALLBACK_MODELS = [
  { id: "htdemucs_ft", label: "4 stems · fine-tuned", stems: STEMS4 },
  { id: "htdemucs", label: "4 stems · fast", stems: STEMS4 },
  { id: "htdemucs_6s", label: "6 stems · guitar + piano", stems: ["vocals", "drums", "bass", "guitar", "piano", "other"] },
];
const FINAL = new Set(["done", "error", "cancelled"]);
const STAGE: Record<string, string> = { queued: "Queued", preparing: "Preparing", downloading: "Downloading", normalizing: "Normalising", separating: "Separating", analyzing: "Analysing", finishing: "Finishing", done: "Done", error: "Failed", cancelled: "Cancelled" };
const FORMATS: Format[] = ["wav", "flac", "mp3"];
const SHORTCUTS: [string, string][] = [
  ["Space", "Play / pause"],
  ["← →", "Seek 5 s"],
  ["[ ]", "Loop in / out"],
  ["L", "Loop on / off"],
  ["O", "Original / stems"],
  ["1–6", "Solo stem"],
];

function useWide() {
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
}

/** "1:30" | "90" -> seconds; "" -> undefined; garbage -> NaN */
function parseClock(v: string): number | undefined {
  const t = v.trim();
  if (!t) return undefined;
  const parts = t.split(":").map((p) => Number(p));
  if (parts.length > 3 || parts.some((n) => !Number.isFinite(n) || n < 0)) return Number.NaN;
  return parts.reduce((a, b) => a * 60 + b, 0);
}

async function runTranscribe(jobId: string, stem: string) {
  const s = useWorkspace.getState();
  if (jobId === DEMO_JOB_ID) { s.setFocusStem(stem); return; }
  const key = `${jobId}:${stem}`;
  s.setMidi(key, { status: "running" });
  try {
    const o = s.midiOpts;
    await transcribe(jobId, stem, { onset: o.onset, frame: o.frame, min_note_ms: o.minNote, pitch_bends: o.bends });
    s.setMidi(key, { status: "done" });
    s.setFocusStem(stem);
    s.upsert(await getJob(jobId));
  } catch (e) {
    s.setMidi(key, { status: "error", error: e instanceof Error ? e.message : "Transcription failed" });
  }
}

/* --------------------------------------------------------------- shell */

export function WorkspaceApp() {
  const health = useWorkerHealth();
  const setHealth = useWorkspace((s) => s.setHealth);
  const history = useWorkspace((s) => s.history);
  const tab = useWorkspace((s) => s.tab);
  const wide = useWide();

  useEffect(() => {
    void Promise.resolve(useWorkspace.persist.rehydrate()).then(() => {
      const s = useWorkspace.getState();
      // Sample track first, so a fresh visitor sees a working dashboard instead of an empty one.
      if (!s.history.length) {
        seedDemoJob();
        s.select(DEMO_JOB_ID);
      } else if (!s.selected && s.history[0]) s.select(s.history[0].id);
    });
    fetch("/api/me/jobs", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) return;
        const j = (await r.json()) as { signedIn?: boolean; data: { id: string; name: string; model: string; createdAt: number }[] };
        if (!j.signedIn) return;
        useWorkspace.getState().setAccount(true);
        useWorkspace.getState().mergeHistory(j.data);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (health !== undefined) setHealth(health);
  }, [health, setHealth]);

  // Load every job in history once; stream the ones still in flight.
  const subs = useRef(new Map<string, () => void>());
  useEffect(() => {
    const { jobs, missing, upsert, markMissing } = useWorkspace.getState();
    for (const ref of history) {
      if (subs.current.has(ref.id) || missing[ref.id]) continue;
      const known = jobs[ref.id];
      if (known && FINAL.has(known.status)) continue;
      subs.current.set(ref.id, () => undefined);
      getJob(ref.id)
        .then((job) => {
          upsert(job);
          if (!FINAL.has(job.status)) {
            const off = subscribeJob(ref.id, (j) => upsert(j), () => markMissing(ref.id));
            subs.current.set(ref.id, off);
          }
        })
        .catch((e) => {
          if (e instanceof WorkerError && e.status === 404) markMissing(ref.id);
          subs.current.delete(ref.id);
        });
    }
  }, [history, health]);
  useEffect(() => {
    const map = subs.current;
    return () => map.forEach((off) => off());
  }, []);

  return (
    <>
      <AppTopBar active="workspace" health={health} />
      {wide ? (
        <Group orientation="horizontal" className="min-h-0 flex-1">
          <Panel defaultSize="20%" minSize="14%" maxSize="34%">
            <JobsPanel />
          </Panel>
          <Separator className="splitter splitter-v" />
          <Panel defaultSize="54%" minSize="34%">
            <MainPanel />
          </Panel>
          <Separator className="splitter splitter-v" />
          <Panel defaultSize="26%" minSize="18%" maxSize="40%">
            <Inspector />
          </Panel>
        </Group>
      ) : (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto">{tab === "jobs" ? <JobsPanel /> : tab === "midi" ? <Inspector /> : tab === "stems" ? <MainPanel /> : <InputPanel />}</div>
          <BottomTabs />
        </>
      )}
    </>
  );
}

function BottomTabs() {
  const tab = useWorkspace((s) => s.tab);
  const setTab = useWorkspace((s) => s.setTab);
  const items: { id: Tab; label: string; icon: typeof Upload }[] = [
    { id: "new", label: "New", icon: Upload },
    { id: "jobs", label: "Jobs", icon: ListMusic },
    { id: "stems", label: "Stems", icon: AudioLines },
    { id: "midi", label: "MIDI", icon: Piano },
  ];
  return (
    <nav aria-label="Workspace sections" className="grid shrink-0 grid-cols-4 border-t border-line-dark bg-ink-950 pb-[env(safe-area-inset-bottom)]">
      {items.map(({ id, label, icon: Icon }) => (
        <button key={id} type="button" onClick={() => setTab(id)} aria-current={tab === id ? "page" : undefined} className={cn("flex h-14 flex-col items-center justify-center gap-1 text-[10.5px] transition-colors", tab === id ? "text-cream-50" : "text-cream-100/45")}>
          <Icon className="h-[18px] w-[18px]" />
          {label}
        </button>
      ))}
    </nav>
  );
}

/** Never show raw upstream diagnostics — map to a short sentence plus a next step. */
function friendlyError(job: Job): string {
  const code = job.error_code ?? "";
  const map: Record<string, string> = {
    URL_DISABLED: "URL import is switched off on this worker. Upload a file instead.",
    INVALID_URL: "That doesn't look like a web address.",
    SOURCE_RESTRICTED: "This source asks for a human check, so the worker can't fetch it.",
    SOURCE_AUTH_REQUIRED: "This source needs an account. Use a public link or upload the file.",
    UNSUPPORTED_SOURCE: "That site isn't supported for import. Use a direct audio link or upload the file.",
    SOURCE_UNAVAILABLE: "The source couldn't be reached or has been removed.",
    DOWNLOAD_TIMEOUT: "The download timed out. Try again or upload the file.",
    FILE_TOO_LARGE: "That file is larger than this worker allows.",
    WORKER_OFFLINE: "The audio worker isn't running.",
    MODEL_UNAVAILABLE: "That model isn't available on this worker.",
    PROCESSING_FAILED: "Processing failed.",
  };
  if (map[code]) return map[code];
  const raw = (job.error ?? "").replace(/https?:\/\/\S+/g, "").replace(/ERROR:[^.]*/g, "").trim();
  return raw && raw.length < 160 ? raw : "Processing failed. Try again, or pick the fast model.";
}

function PanelHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-line-dark px-3">
      <h2 className="font-mono text-eyebrow uppercase text-cream-100/50">{title}</h2>
      <div className="flex items-center gap-1">{children}</div>
    </div>
  );
}

/* ---------------------------------------------------------------- jobs */

function statusTone(job?: Job, missing?: boolean): "ok" | "warn" | "bad" | "idle" {
  if (missing || !job) return "idle";
  if (job.status === "done") return "ok";
  if (job.status === "error") return "bad";
  return "warn";
}

function JobsPanel() {
  const router = useRouter();
  const { history, jobs, missing, selected, select, forget, renameJob, account } = useWorkspace();
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);

  const remove = async (id: string) => {
    try {
      await deleteJob(id);
    } catch {
      /* already gone on the worker */
    }
    forget(id);
    if (account) void fetch(`/api/me/jobs?id=${id}`, { method: "DELETE" });
  };

  const actions = (id: string, name: string): MenuAction[] => {
    const ready = jobs[id]?.status === "done";
    return [
      { label: "Open", icon: <AudioLines className="h-3.5 w-3.5" />, onSelect: () => select(id) },
      { label: "Rename", icon: <Pencil className="h-3.5 w-3.5" />, onSelect: () => setRenaming({ id, name }) },
      { label: "Open in Studio", icon: <SlidersHorizontal className="h-3.5 w-3.5" />, disabled: !ready, onSelect: () => router.push(`/studio?job=${id}`) },
      { label: "Download", icon: <Download className="h-3.5 w-3.5" />, children: FORMATS.map((f) => ({ label: `Stems · ${f.toUpperCase()}`, disabled: !ready, onSelect: () => window.open(zipUrl(id, f, "stems"), "_self") })) },
      "separator",
      { label: jobs[id] && !FINAL.has(jobs[id].status) ? "Cancel" : "Remove", icon: <Trash2 className="h-3.5 w-3.5" />, danger: true, onSelect: () => void remove(id) },
    ];
  };

  return (
    <div className="flex h-full flex-col">
      <PanelHeader title={`Jobs${history.length ? ` · ${history.length}` : ""}`}>
        <IconButton label="New job" onClick={() => select(null)}>
          <Plus className="h-4 w-4" />
        </IconButton>
      </PanelHeader>
      {history.length === 0 ? (
        <p className="px-3 py-4 text-[12.5px] text-cream-100/45">No jobs yet.</p>
      ) : (
        <ul className="thin-scroll flex-1 overflow-y-auto p-1.5">
          {history.map((ref) => {
            const job = jobs[ref.id];
            const gone = missing[ref.id];
            const o = job?.options;
            const tags = [ref.model, o?.two_stems ? `only ${o.two_stems}` : null, o && o.shifts > 1 ? `${o.shifts}×` : null].filter(Boolean).join(" · ");
            return (
              <li key={ref.id}>
                <ContextActions items={actions(ref.id, ref.name)}>
                  <div
                    role="button"
                    tabIndex={0}
                    aria-current={selected === ref.id ? "true" : undefined}
                    onClick={() => select(ref.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        select(ref.id);
                      }
                    }}
                    className={cn("group flex items-center gap-2.5 rounded-control px-2 py-2 outline-none transition-colors focus-visible:ring-1 focus-visible:ring-ember-400", selected === ref.id ? "bg-white/[0.07]" : "hover:bg-white/[0.04]")}
                  >
                    <Dot tone={statusTone(job, gone)} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px]">{ref.name}</span>
                      <span className="tnum block truncate font-mono text-[10.5px] text-cream-100/40">
                        {gone ? "expired" : job && !FINAL.has(job.status) ? `$<span className={cn("shimmer", job.status === "running" && "shimmer")}>{STAGE[job.stage] ?? job.stage}</span> ${Math.round(job.progress * 100)}%${job.position ? ` · #${job.position}` : ""}` : tags}
                      </span>
                    </span>
                    <Menu
                      items={actions(ref.id, ref.name)}
                      trigger={
                        <button type="button" aria-label={`Actions for ${ref.name}`} onClick={(e) => e.stopPropagation()} className="grid h-7 w-7 place-items-center rounded-md text-cream-100/50 opacity-100 hover:bg-white/[0.06] hover:text-cream-50 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100">
                          <MoreHorizontal className="h-4 w-4" />
                        </button>
                      }
                    />
                  </div>
                </ContextActions>
              </li>
            );
          })}
        </ul>
      )}
      {!account ? (
        <p className="border-t border-line-dark px-3 py-2.5 text-[11.5px] text-cream-100/40">
          Saved in this browser.{" "}
          <Link href="/login?next=/workspace" className="underline underline-offset-2 hover:text-cream-100">
            Log in
          </Link>{" "}
          to sync.
        </p>
      ) : null}
      <RenameDialog
        value={renaming}
        onClose={() => setRenaming(null)}
        onSave={(name) => {
          if (!renaming) return;
          renameJob(renaming.id, name);
          if (account) void fetch("/api/me/jobs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: renaming.id, name, model: jobs[renaming.id]?.model }) });
        }}
      />
    </div>
  );
}

function RenameDialog({ value, onClose, onSave, title = "Rename" }: { value: { id: string; name: string } | null; onClose: () => void; onSave: (name: string) => void; title?: string }) {
  const [name, setName] = useState("");
  useEffect(() => {
    if (value) setName(value.name);
  }, [value]);
  const save = () => {
    const v = name.trim();
    if (v) onSave(v.slice(0, 120));
    onClose();
  };
  return (
    <Modal
      open={Boolean(value)}
      onOpenChange={(o) => !o && onClose()}
      title={title}
      footer={
        <>
          <AppButton onClick={onClose}>Cancel</AppButton>
          <AppButton tone="solid" onClick={save}>
            Save
          </AppButton>
        </>
      }
    >
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} aria-label="Name" className="field field-dark h-9 text-[13px]" />
    </Modal>
  );
}

/* --------------------------------------------------------------- input */

function InputPanel() {
  const sup = useWorkerState();
  const workerState = sup.state;
  const starting = sup.starting;
  const health = sup.online ? sup.health : null;
  const addJob = useWorkspace((s) => s.addJob);
  const account = useWorkspace((s) => s.account);
  const models = health?.models?.length ? health.models : FALLBACK_MODELS;
  const [mode, setMode] = useState<"file" | "url">("file");
  const [model, setModel] = useState("htdemucs");
  const [files, setFiles] = useState<File[]>([]);
  const [url, setUrl] = useState("");
  const [drag, setDrag] = useState(false);
  const [open, setOpen] = useState(false);
  const [isolate, setIsolate] = useState("all");
  const [passes, setPasses] = useState("1");
  const [overlap, setOverlap] = useState(0.25);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [upload, setUpload] = useState<{ busy: boolean; progress: number; error: string | null }>({ busy: false, progress: 0, error: null });
  const offline = sup.state?.state === "error" || sup.state?.state === "disabled";
  const urlBlocked = mode === "url";
  const stems = models.find((m) => m.id === model)?.stems ?? STEMS4;
  const custom = [isolate !== "all", passes !== "1", overlap !== 0.25, Boolean(start || end)].filter(Boolean).length;

  useEffect(() => {
    if (isolate !== "all" && !stems.includes(isolate)) setIsolate("all");
  }, [stems, isolate]);

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDrag(false);
    const list = Array.from(e.dataTransfer.files ?? []);
    if (list.length) setFiles(list);
  };

  const submit = async () => {
    const a = parseClock(start);
    const b = parseClock(end);
    if (Number.isNaN(a) || Number.isNaN(b)) return setUpload({ busy: false, progress: 0, error: "Range: use m:ss." });
    if (a !== undefined && b !== undefined && b < a + 1) return setUpload({ busy: false, progress: 0, error: "Range: 1 s minimum." });
    const options = { shifts: Number(passes), overlap, two_stems: isolate === "all" ? null : isolate, start: a ?? null, end: b ?? null };
    const list: (File | undefined)[] = mode === "file" ? files : [undefined];
    if (mode === "url") {
      const clean = cleanUrl(url);
      if (!clean) return setUpload({ busy: false, progress: 0, error: "That doesn't look like a web address." });
      const dup = useWorkspace.getState().history.find((h) => h.name === clean);
      if (dup) {
        useWorkspace.getState().select(dup.id);
        return setUpload({ busy: false, progress: 0, error: null });
      }
    }
    setUpload({ busy: true, progress: 0, error: null });
    try {
      for (let i = 0; i < list.length; i++) {
        const job = await createJob({ file: list[i], url: mode === "url" ? cleanUrl(url) : undefined, model, options }, (p) => setUpload((u) => ({ ...u, progress: (i + p) / list.length })));
        addJob(job);
        if (account) void fetch("/api/me/jobs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: job.id, name: job.name, model: job.model }) });
      }
      setFiles([]);
      setUrl("");
      setUpload({ busy: false, progress: 0, error: null });
    } catch (e) {
      setUpload({ busy: false, progress: 0, error: e instanceof Error ? e.message : "Upload failed." });
    }
  };

  const ready = !offline && !starting && !upload.busy && (mode === "file" ? files.length > 0 : /^https?:\/\//.test(url.trim()) && !urlBlocked);
  const size = files.reduce((n, f) => n + f.size, 0);
  const clock = "field field-dark h-8 w-[4.6rem] px-2 text-center font-mono text-[12px]";

  return (
    <div className="flex h-full flex-col">
      <PanelHeader title="New job" />
      <div className="thin-scroll flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-xl">
          {offline || starting ? (
            <div
              role={starting ? "status" : "alert"}
              className={cn("mb-5 flex gap-3 border-l pl-3 text-[13px] text-cream-100/80", starting ? "border-[var(--accent)]" : "border-amber-400")}
            >
              {starting ? (
                <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" style={{ color: "var(--accent)" }} />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              )}
              <div>
                {starting ? (
                  <>
                    <p className="shimmer">Starting audio worker — {workerState?.detail ?? "preparing environment"}</p>
                    <p className="tnum mt-1 font-mono text-[11px] text-cream-100/50">First start installs Python, Demucs and Basic Pitch. Models download on the first job.</p>
                  </>
                ) : (
                  <>
                    <p>The audio worker couldn&apos;t start: {workerState?.detail ?? "unknown error"}.</p>
                    <p className="tnum mt-1 font-mono text-[11px] text-cream-100/50">
                      Autostart is on. Manual: <code className="font-mono">docker compose up</code> or <code className="font-mono">worker/scripts/dev.sh start</code>.{" "}
                      <Link href="/docs/worker-troubleshooting" className="underline underline-offset-2">
                        Troubleshooting
                      </Link>
                    </p>
                  </>
                )}
              </div>
            </div>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Segmented
              label="Source"
              value={mode}
              onValueChange={(v) => setMode(v as "file" | "url")}
              options={[
                { value: "file", label: "File" },
                { value: "url", label: "URL" },
              ]}
            />
            <div className="flex items-center gap-2">
              <Select label="Model" value={model} onValueChange={setModel} className="w-44 sm:w-52" options={models.map((m) => ({ value: m.id, label: m.id, hint: m.label }))} />
              <AppButton tone="outline" aria-expanded={open} aria-controls="job-options" onClick={() => setOpen((o) => !o)} className={cn(open && "bg-white/[0.07]")}>
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Options</span>
                {custom ? <span className="tnum grid h-4 min-w-4 place-items-center rounded-full bg-ember-400 px-1 text-[10px] font-semibold text-ink-950">{custom}</span> : null}
              </AppButton>
            </div>
          </div>

          {open ? (
            <div id="job-options" className="mt-3 grid gap-x-8 gap-y-0.5 border-y border-line-dark py-2 sm:grid-cols-2">
              <Param label="Isolate">
                <Select label="Isolate one stem" value={isolate} onValueChange={setIsolate} className="w-full" options={[{ value: "all", label: "All stems" }, ...stems.map((s) => ({ value: s, label: `Only ${s}`, hint: s === "vocals" ? "+ instrumental" : "+ backing" }))]} />
              </Param>
              <Param label="Passes" value={`${passes}×`}>
                <Segmented
                  label="Shift passes"
                  value={passes}
                  onValueChange={setPasses}
                  options={[
                    { value: "1", label: "1", title: "Fastest" },
                    { value: "2", label: "2", title: "Cleaner · 2× time" },
                    { value: "4", label: "4", title: "Cleanest · 4× time" },
                  ]}
                />
              </Param>
              <Param label="Overlap" value={overlap.toFixed(2)}>
                <Slider label="Segment overlap" min={0.1} max={0.5} step={0.05} value={overlap} onChange={setOverlap} />
              </Param>
              <Param label="Range">
                <input value={start} onChange={(e) => setStart(e.target.value)} placeholder="0:00" aria-label="Range start (m:ss)" className={clock} />
                <span className="px-1.5 text-cream-100/40">–</span>
                <input value={end} onChange={(e) => setEnd(e.target.value)} placeholder="end" aria-label="Range end (m:ss)" className={clock} />
              </Param>
            </div>
          ) : null}

          {mode === "file" ? (
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={onDrop}
              className={cn("mt-4 flex min-h-[200px] cursor-pointer flex-col items-center justify-center gap-3 rounded-panel border border-dashed px-6 text-center transition-colors", drag ? "border-ember-400 bg-ember-400/[0.05]" : "border-line-dark-strong hover:bg-white/[0.03]")}
            >
              <input type="file" multiple className="sr-only" accept="audio/*,video/*,.flac,.m4a,.ogg,.opus,.wav,.mp3,.aac,.aiff,.webm,.mp4" onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
              <FileAudio className="h-6 w-6 text-cream-100/60" />
              {files.length ? (
                <span className="max-w-full truncate text-[13.5px]">
                  {files.length === 1 ? files[0].name : `${files.length} files`} <span className="tnum text-cream-100/45">· {(size / 1048576).toFixed(1)} MB</span>
                </span>
              ) : (
                <span className="text-[13.5px] text-cream-100/80">Drop audio or browse</span>
              )}
              <span className="tnum text-[11.5px] text-cream-100/40">
                Audio/video files · batch{health ? ` · ${health.max_upload_mb} MB · ${Math.round(health.max_duration_seconds / 60)} min` : ""}
              </span>
            </label>
          ) : (
            <div className="mt-4">
              <label className="relative block">
                <span className="sr-only">Audio URL</span>
                <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cream-100/45" />
                <input
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && ready) {
                      e.preventDefault();
                      void submit();
                    }
                  }}
                  inputMode="url"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Paste a direct audio link…"
                  className="field field-dark h-11 pl-9 pr-4 text-[13.5px]"
                />
              </label>
              <p className="mt-2 text-[11.5px] text-cream-100/45">
                {urlBlocked ? (
                  "URL import is switched off on this worker. Upload a file instead."
                ) : (
                  <>
                    Press Enter to import.{" "}
                    <Tip
                      label={isDirectMedia(url) ? "Direct media file: the worker streams it without an extractor." : "Video pages are fetched by yt-dlp with deno. Restricted sources can't be imported — upload the file or use a direct audio link."}
                    >
                      <span className="cursor-help underline decoration-dotted underline-offset-2">Source rules</span>
                    </Tip>
                  </>
                )}
              </p>
            </div>
          )}

          {upload.busy ? (
            <div className="mt-4">
              <Progress value={upload.progress} indeterminate={mode === "url"} />
              <p className="tnum mt-1.5 font-mono text-[11px] text-cream-100/50">{mode === "file" ? `Uploading ${Math.round(upload.progress * 100)}%` : "Submitting"}</p>
            </div>
          ) : null}
          {upload.error ? (
            <p role="alert" className="mt-4 border-l border-[#f07272] pl-3 text-[13px] text-[#f3a4a4]">
              {upload.error}
            </p>
          ) : null}

          <AppButton tone="solid" className="mt-5 h-10 w-full text-[13px]" disabled={!ready} onClick={submit}>
            <Brain className="h-4 w-4" />
            {files.length > 1 ? `Separate ${files.length}` : "Separate"}
          </AppButton>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- main */

function MainPanel() {
  const selected = useWorkspace((s) => s.selected);
  const job = useWorkspace((s) => (s.selected ? s.jobs[s.selected] : undefined));
  const missing = useWorkspace((s) => (s.selected ? s.missing[s.selected] : false));
  if (!selected) return <InputPanel />;
  if (missing)
    return (
      <div className="flex h-full flex-col">
        <PanelHeader title="Job" />
        <p className="p-4 text-[13px] text-cream-100/60">Expired on the worker. Remove it and run again.</p>
      </div>
    );
  if (!job)
    return (
      <div className="flex h-full flex-col">
        <PanelHeader title="Job" />
        <p className="flex items-center gap-2 p-4 text-[13px] text-cream-100/60">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading
        </p>
      </div>
    );
  return <JobView key={job.id} job={job} />;
}

function JobView({ job }: { job: Job }) {
  const router = useRouter();
  const ref = useWorkspace((s) => s.history.find((h) => h.id === job.id));
  const upsert = useWorkspace((s) => s.upsert);
  const name = ref?.name ?? job.name;
  const r = job.result;
  const running = !FINAL.has(job.status);
  const meta = [job.model, job.device?.toUpperCase(), r ? formatTime(r.duration) : null, r?.bpm ? `${r.bpm} BPM` : null, r?.key ?? null, r?.lufs != null ? `${r.lufs} LUFS` : null].filter(Boolean).join(" · ");

  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-11 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line-dark px-3 py-2">
        <div className="min-w-0">
          <h2 className="truncate text-[14px] font-medium">{name}</h2>
          <p className="tnum truncate font-mono text-[10.5px] text-cream-100/45">{meta}</p>
        </div>
        {job.status === "done" ? (
          <div className="flex items-center gap-1">
            <Menu
              items={[
                ...FORMATS.map((f) => ({ label: `Stems · ${f.toUpperCase()}`, onSelect: () => window.open(zipUrl(job.id, f, "stems"), "_self") })),
                "separator" as const,
                { label: "MIDI", disabled: !Object.keys(job.midi ?? {}).length, onSelect: () => window.open(zipUrl(job.id, "wav", "midi"), "_self") },
                { label: "Everything · WAV + MIDI", onSelect: () => window.open(zipUrl(job.id, "wav", "stems,midi"), "_self") },
              ]}
              trigger={
                <AppButton tone="outline" size="sm">
                  <Download className="h-3.5 w-3.5" />
                  Download
                </AppButton>
              }
            />
            <AppButton tone="outline" size="sm" onClick={() => router.push(`/studio?job=${job.id}`)}>
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Open in Studio</span>
            </AppButton>
          </div>
        ) : null}
      </div>

      {running ? (
        <div className="p-4 sm:p-6">
          <div className="flex items-baseline justify-between gap-4">
            <p className="text-[13px]">
              <span className={cn("shimmer", job.status === "running" && "shimmer")}>{STAGE[job.stage] ?? job.stage}</span>
              {job.status === "queued" && job.position ? <span className="tnum text-cream-100/50"> · #{job.position} in queue</span> : null}
            </p>
            <p className="tnum font-mono text-[12px] text-cream-100/60">{Math.round(job.progress * 100)}%</p>
          </div>
          <Progress className="mt-2.5" value={job.progress} indeterminate={job.status === "queued"} />
          <p className="tnum mt-2 flex justify-between font-mono text-[11px] text-cream-100/45">
            <span>{job.detail ?? (job.status === "queued" ? "waiting for the worker" : "")}</span>
            <span>{job.stage === "separating" ? formatEta(job.eta_seconds) : ""}</span>
          </p>
          <AppButton className="mt-5" size="sm" onClick={() => void deleteJob(job.id).catch(() => undefined)}>
            Cancel
          </AppButton>
        </div>
      ) : job.status === "error" ? (
        <div className="p-4 sm:p-6">
          <p role="alert" className="border-l border-[#ff6259] pl-3 text-[13px] text-[#ff8b84]">
            {friendlyError(job)}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <AppButton
              tone="outline"
              size="sm"
              onClick={async () => {
                const j = await retryJob(job.id);
                upsert(j);
                subscribeJob(job.id, upsert);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry
            </AppButton>
            <AppButton tone="outline" size="sm" onClick={() => useWorkspace.getState().select(null)}>
              <Upload className="h-3.5 w-3.5" />
              Upload a file instead
            </AppButton>
            <Link href="/docs/workspace" className="inline-flex h-8 items-center rounded-control px-2.5 text-[12px] text-cream-100/60 hover:text-cream-50">
              Authorised import docs
            </Link>
          </div>
        </div>
      ) : job.status === "cancelled" ? (
        <p className="p-4 text-[13px] text-cream-100/60">Cancelled.</p>
      ) : (
        <StemsList job={job} name={name} />
      )}
    </div>
  );
}

/* --------------------------------------------------------------- stems */

const stemToggle = (on: boolean, tone: "amber" | "emerald") =>
  cn(
    "h-6 w-6 rounded-[5px] border text-[10px] font-semibold transition-colors",
    on ? (tone === "amber" ? "border-amber-400/60 bg-amber-400/15 text-amber-200" : "border-emerald-400/60 bg-emerald-400/15 text-emerald-200") : "border-line-dark-strong text-cream-100/55 hover:bg-white/[0.05]",
  );

function StemsList({ job, name }: { job: Job; name: string }) {
  const player = useMemo(() => new StemPlayer(), []);
  const [els, setEls] = useState<Record<string, HTMLAudioElement>>({});
  const [peaks, setPeaks] = useState<Record<string, number[]>>({});
  const [beats, setBeats] = useState<number[]>([]);
  const [mixOpen, setMixOpen] = useState(false);
  const [vizOpen, setVizOpen] = useState(false);
  const [fullStem, setFullStem] = useState<string | null>(null);
  const [, force] = useState(0);
  const setTime = useWorkspace((s) => s.setTime);
  const time = useWorkspace((s) => s.time);
  const hidden = useWorkspace((s) => s.hidden);
  const all = useMemo(() => job.result?.stems ?? [], [job.result?.stems]);
  const stems = all.filter((s) => !hidden[`${job.id}:${s}`]);
  const duration = job.result?.duration ?? 0;
  const { loop } = player;

  const boost = useSettings((x) => x.volumeBoost);
  useEffect(() => {
    player.setBoost(boost ? 2 : 1);
  }, [player, boost]);

  useEffect(() => {
    const off = player.subscribe(() => force((n) => n + 1));
    let raf = 0;
    let last = -1;
    const tick = () => {
      const t = player.time;
      if (Math.abs(t - last) > 0.03) {
        last = t;
        setTime(t);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      off();
      cancelAnimationFrame(raf);
      player.destroy();
    };
  }, [player, setTime]);

  const isDemo = job.id === DEMO_JOB_ID;
  useEffect(() => {
    if (isDemo) {
      void loadDemoAssets().then((p) => setPeaks((prev) => ({ ...prev, ...p })));
      return;
    }
    let alive = true;
    for (const s of all) {
      fetch(peaksUrl(job.id, s))
        .then((r) => r.json() as Promise<{ peaks: number[] }>)
        .then((j) => alive && setPeaks((p) => ({ ...p, [s]: j.peaks })))
        .catch(() => undefined);
    }
    void getBeats(job.id).then((b) => alive && setBeats(b));
    return () => {
      alive = false;
    };
  }, [job.id, all, isDemo]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || t.closest("input, textarea, select, [role='slider'], [role='menu'], [role='dialog'], [role='listbox']")) return;
      const k = e.key.toLowerCase();
      if (e.key === " ") {
        e.preventDefault();
        player.toggle();
      } else if (e.key === "ArrowRight") player.seek(player.time + 5);
      else if (e.key === "ArrowLeft") player.seek(player.time - 5);
      else if (e.key === "[") player.setLoop({ a: player.time, b: player.loop.b > player.time ? player.loop.b : player.duration });
      else if (e.key === "]") player.setLoop({ b: player.time, on: true });
      else if (k === "l") player.setLoop({ on: !player.loop.on });
      else if (k === "o") player.setOriginal(!player.original);
      else if (/^[1-9]$/.test(e.key)) {
        const s = all[Number(e.key) - 1];
        if (s) player.setMix(s, { soloed: !player.getMix(s).soloed });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [player, all]);

  const viz: VizSource = useMemo(
    () => ({ spectrum: () => player.spectrum(), wave: () => player.wave(), levels: () => player.levels(), playing: () => player.playing }),
    [player],
  );

  const attach = useCallback(
    (key: string) => (el: HTMLAudioElement | null) => {
      if (!el) return;
      setEls((prev) => {
        if (prev[key] === el) return prev;
        player.attach(key, el);
        return { ...prev, [key]: el };
      });
    },
    [player],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-11 shrink-0 flex-wrap items-center gap-x-2 gap-y-1.5 border-b border-line-dark px-3 py-1.5">
        <button type="button" onClick={() => player.toggle()} aria-label={player.playing ? "Pause" : "Play"} className="grid h-8 w-8 place-items-center rounded-full bg-cream-100 text-ink-900 transition-transform hover:scale-[1.04]">
          {player.playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-px" />}
        </button>
        <span className="tnum font-mono text-[11px] text-cream-100/60">
          {formatTime(time)} / {formatTime(duration)}
        </span>
        <div role="group" aria-label="Loop" className="flex items-center">
          <IconButton label="Loop in ( [ )" className="w-7 font-mono text-[11px]" onClick={() => player.setLoop({ a: player.time, b: loop.b > player.time ? loop.b : duration })}>
            A
          </IconButton>
          <IconButton label="Loop out ( ] )" className="w-7 font-mono text-[11px]" onClick={() => player.setLoop({ b: player.time, on: true })}>
            B
          </IconButton>
          <IconButton label="Loop (L)" active={loop.on} onClick={() => player.setLoop({ on: !loop.on })}>
            <Repeat className="h-3.5 w-3.5" />
          </IconButton>
        </div>
        <Select
          label="Speed"
          value={String(player.rate)}
          onValueChange={(v) => player.setRate(Number(v))}
          className="w-[5.6rem]"
          options={[0.5, 0.75, 1, 1.25, 1.5].map((r) => ({ value: String(r), label: `${r}×` }))}
        />
        <Segmented
          label="Listen to"
          value={player.original ? "mix" : "stems"}
          onValueChange={(v) => player.setOriginal(v === "mix")}
          options={[
            { value: "stems", label: "Stems" },
            { value: "mix", label: "Original", title: "A/B against the source (O)" },
          ]}
        />
        <div className="ml-auto flex items-center gap-1">
          <Pop
            className="w-56"
            trigger={
              <IconButton label="Shortcuts" tooltip={false}>
                <Keyboard className="h-4 w-4" />
              </IconButton>
            }
          >
            <dl className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2">
              {SHORTCUTS.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt>
                    <Kbd>{k}</Kbd>
                  </dt>
                  <dd className="text-cream-100/70">{v}</dd>
                </div>
              ))}
            </dl>
          </Pop>
          <AppButton tone="outline" size="sm" onClick={() => setVizOpen((v) => !v)} aria-expanded={vizOpen}>
            <Activity className="h-3.5 w-3.5" />
            Analyse
          </AppButton>
          <AppButton tone="outline" size="sm" onClick={() => setMixOpen(true)}>
            <Blend className="h-3.5 w-3.5" />
            Mix
          </AppButton>
        </div>
      </div>

      <div className="grid shrink-0 border-b border-line-dark px-3 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:gap-3">
        <span className="hidden items-center font-mono text-[10px] uppercase tracking-[0.1em] text-cream-100/35 sm:flex">{beats.length ? `${beats.length} beats` : ""}</span>
        <div
          className="relative h-5 cursor-pointer touch-none"
          aria-hidden
          onPointerDown={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            player.seek(((e.clientX - r.left) / r.width) * duration);
          }}
        >
          {loop.b > loop.a ? <div className={cn("absolute inset-y-0", loop.on ? "bg-ember-400/25 shadow-[inset_1px_0_0_#e0603f,inset_-1px_0_0_#e0603f]" : "bg-white/[0.06]")} style={{ left: `${(loop.a / duration) * 100}%`, width: `${((loop.b - loop.a) / duration) * 100}%` }} /> : null}
          {beats.map((t, i) => (
            <span key={i} className={cn("absolute bottom-0 w-px", i % 4 === 0 ? "h-2.5 bg-cream-100/45" : "h-1.5 bg-cream-100/20")} style={{ left: `${(t / duration) * 100}%` }} />
          ))}
        </div>
      </div>

      {vizOpen ? (
        <div className="border-b border-line-dark p-2">
          <VisualizerPanel source={viz} color={colorFor(stems[0] ?? "mix")} height={150} compact />
        </div>
      ) : null}
      <ul className={cn("thin-scroll flex-1 divide-y divide-line-dark overflow-y-auto transition-opacity", player.original && "opacity-45")}>
        {stems.map((s, i) => (
          <StemRow key={s} job={job} stem={s} index={i} player={player} media={els[s] ?? null} peaks={peaks[s] ?? null} duration={duration} />
        ))}
      </ul>
      <div className="flex min-h-8 shrink-0 items-center justify-between gap-3 border-t border-line-dark px-3 text-[11px] text-cream-100/40">
        {all.length > stems.length ? (
          <button type="button" onClick={() => all.forEach((s) => useWorkspace.getState().setHidden(`${job.id}:${s}`, false))} className="hover:text-cream-100">
            Show {all.length - stems.length} hidden
          </button>
        ) : (
          <span />
        )}
        <span className="tnum font-mono">{job.result ? `separated in ${job.result.separation_seconds}s` : ""}</span>
      </div>

      {all.map((s) => (
        <audio key={s} ref={attach(s)} src={isDemo ? demoStemUrl(s) : stemUrl(job.id, s, "mp3")} preload="auto" className="hidden" />
      ))}
      <audio ref={attach("mix")} src={isDemo ? "/demo/mix.mp3" : mixUrl(job.id)} preload="auto" className="hidden" />
      <MixDialog open={mixOpen} onOpenChange={setMixOpen} job={job} name={name} player={player} stems={all} />

    </div>
  );
}

function MixDialog({ open, onOpenChange, job, name, player, stems }: { open: boolean; onOpenChange: (o: boolean) => void; job: Job; name: string; player: StemPlayer; stems: string[] }) {
  const [semitones, setSemitones] = useState(0);
  const [tempo, setTempo] = useState(100);
  const [format, setFormat] = useState<Format>("wav");
  const [state, setState] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });
  const audible = open ? player.audible(stems) : {};
  const names = Object.keys(audible);

  const render = async () => {
    if (!names.length) return setState({ busy: false, error: "Nothing audible." });
    setState({ busy: true, error: null });
    try {
      const blob = await renderMix(job.id, { stems: audible, semitones, tempo: tempo / 100, format });
      const tags = [semitones ? `${semitones > 0 ? "+" : ""}${semitones}st` : "", tempo !== 100 ? `${tempo}pct` : ""].filter(Boolean).join(" ");
      downloadBlob(blob, `${safeFilename(name)} - mix${tags ? ` ${tags}` : ""}.${format}`);
      setState({ busy: false, error: null });
      onOpenChange(false);
    } catch (e) {
      setState({ busy: false, error: e instanceof Error ? e.message : "Render failed." });
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Export mix"
      footer={
        <>
          <AppButton onClick={() => onOpenChange(false)}>Cancel</AppButton>
          <AppButton tone="solid" onClick={render} disabled={state.busy}>
            {state.busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            Render
          </AppButton>
        </>
      }
    >
      <div className="grid gap-1">
        <Param label="Stems" value={`${names.length}/${stems.length}`}>
          <span className="truncate text-[12px] capitalize text-cream-100/75">{names.length ? names.join(", ") : "none"}</span>
        </Param>
        <Param label="Pitch">
          <Stepper label="Pitch in semitones" min={-12} max={12} value={semitones} onChange={setSemitones} format={(v) => `${v > 0 ? "+" : ""}${v} st`} />
        </Param>
        <Param label="Tempo" value={`${tempo}%`}>
          <Slider label="Tempo percent" min={50} max={150} step={1} value={tempo} onChange={setTempo} />
        </Param>
        <Param label="Format">
          <Segmented label="Format" value={format} onValueChange={(v) => setFormat(v as Format)} options={FORMATS.map((f) => ({ value: f, label: f.toUpperCase() }))} />
        </Param>
      </div>
      <p className="mt-3 text-[11.5px] text-cream-100/45">Uses the current mute, solo and gain.</p>
      {state.error ? (
        <p role="alert" className="mt-2 border-l border-[#f07272] pl-3 text-[12.5px] text-[#f3a4a4]">
          {state.error}
        </p>
      ) : null}
    </Modal>
  );
}

function StemRow({ job, stem, index, player, media, peaks, duration }: { job: Job; stem: string; index: number; player: StemPlayer; media: HTMLAudioElement | null; peaks: number[] | null; duration: number }) {
  const router = useRouter();
  const key = `${job.id}:${stem}`;
  const label = useWorkspace((s) => s.labels[key]) ?? stem;
  const midi = useWorkspace((s) => s.midi[key]);
  const { setLabel, setHidden, setFocusStem, setTab } = useWorkspace.getState();
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [fullStem, setFullStem] = useState(false);
  const mix = player.getMix(stem);
  const color = colorFor(stem, index);
  const done = Boolean(job.midi?.[stem]) || midi?.status === "done";

  const playOnly = () => {
    for (const s of job.result?.stems ?? []) player.setMix(s, { soloed: s === stem });
    player.setOriginal(false);
    void player.play();
  };

  const isDemoStem = job.id === DEMO_JOB_ID;
  const items: MenuAction[] = [
    { label: "Play solo", icon: <Play className="h-3.5 w-3.5" />, onSelect: playOnly },
    {
      label: "Download",
      icon: <Download className="h-3.5 w-3.5" />,
      children: [
        ...FORMATS.filter((f) => f !== "flac").map((f) => ({
          label: f.toUpperCase(),
          disabled: f !== "mp3" && isDemoStem,
          onSelect: () => window.open(isDemoStem ? demoStemUrl(stem, "mp3") : stemUrl(job.id, stem, f, true), "_self"),
        })),
        { label: "MIDI", disabled: !done || isDemoStem, onSelect: () => window.open(midiFileUrl(job.id, stem, true), "_self") },
      ],
    },
    { label: "Rename", icon: <Pencil className="h-3.5 w-3.5" />, onSelect: () => setRenaming({ id: key, name: label }) },
    { label: done ? "Transcribe again" : "Transcribe to MIDI", icon: <Wand2 className="h-3.5 w-3.5" />, disabled: isDemoStem || midi?.status === "running", onSelect: () => void runTranscribe(job.id, stem) },
    { label: "Open in Studio", icon: <SlidersHorizontal className="h-3.5 w-3.5" />, onSelect: () => router.push(`/studio?job=${job.id}&focus=${stem}`) },
    "separator",
    { label: "Remove from view", icon: <EyeOff className="h-3.5 w-3.5" />, danger: true, onSelect: () => setHidden(key, true) },
  ];

  return (
    <li>
      <ContextActions items={items}>
        <div tabIndex={0} aria-label={`${label} stem`} className="grid gap-2 px-3 py-2.5 outline-none focus-visible:bg-white/[0.03] sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:items-center sm:gap-3">
          <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-start">
            <button type="button" onClick={() => setFullStem(true)} title="Fullscreen waveform" className="flex min-w-0 items-center gap-2 text-left text-[13px] capitalize hover:text-cream-50">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
              <span className="truncate">{label}</span>
            </button>
            <div className="flex items-center gap-0.5">
              <button type="button" aria-pressed={mix.muted} aria-label={`Mute ${label}`} onClick={() => player.setMix(stem, { muted: !mix.muted })} className={stemToggle(mix.muted, "amber")}>
                M
              </button>
              <button type="button" aria-pressed={mix.soloed} aria-label={`Solo ${label}`} onClick={() => player.setMix(stem, { soloed: !mix.soloed })} className={stemToggle(mix.soloed, "emerald")}>
                S
              </button>
              <IconButton
                label={midi?.status === "running" ? "Transcribing" : done ? "MIDI ready — show" : midi?.status === "error" ? `Failed: ${midi.error}` : "Transcribe to MIDI"}
                className="h-6 w-6"
                onClick={() => {
                  if (done) {
                    setFocusStem(stem);
                    setTab("midi");
                  } else void runTranscribe(job.id, stem);
                }}
                disabled={midi?.status === "running" || (isDemoStem && !done)}
              >
                {midi?.status === "running" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : done ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Wand2 className={cn("h-3.5 w-3.5", midi?.status === "error" && "text-[#f07272]")} />}
              </IconButton>
              <Menu
                items={items}
                trigger={
                  <button type="button" aria-label={`More for ${label}`} className="grid h-6 w-6 place-items-center rounded-md text-cream-100/50 hover:bg-white/[0.06] hover:text-cream-50">
                    <MoreHorizontal className="h-3.5 w-3.5" />
                  </button>
                }
              />
            </div>
            <div className="hidden w-full sm:block">
              <Slider label={`${label} gain`} value={mix.volume} onChange={(v) => player.setMix(stem, { volume: v })} />
            </div>
          </div>
          <Waveform label={label} media={media} peaks={peaks} duration={duration} color={color} height={44} onSeek={(t) => player.seek(t)} />
        </div>
      </ContextActions>
      <RenameDialog value={renaming} onClose={() => setRenaming(null)} onSave={(v) => setLabel(key, v)} title="Rename stem" />
      <BigModal
        open={fullStem}
        onOpenChange={(o) => !o && setFullStem(false)}
        title={`${label} · waveform`}
        footer={
          <AppButton tone="solid" onClick={() => setFullStem(false)}>
            Close
          </AppButton>
        }
      >
        <div className="h-56">
          <Waveform
            label={`${label} fullscreen`}
            media={media}
            peaks={peaks}
            duration={duration}
            color={color}
            height={210}
            onSeek={(t) => player.seek(t)}
            className="rounded-panel"
          />
        </div>
        <p className="mt-2 text-center font-mono text-[10.5px] text-cream-100/45">Click to seek · drag to scrub · {formatTime(duration)} total</p>
      </BigModal>
    </li>
  );
}

/* ----------------------------------------------------------- inspector */

function MidiSettings({ onRerun, busy }: { onRerun?: () => void; busy?: boolean }) {
  const o = useWorkspace((s) => s.midiOpts);
  const set = useWorkspace((s) => s.setMidiOpts);
  return (
    <Pop
      className="w-72"
      trigger={
        <IconButton label="MIDI settings" tooltip={false}>
          <Settings2 className="h-4 w-4" />
        </IconButton>
      }
    >
      <div className="grid gap-0.5">
        <Param label="Onset" value={o.onset.toFixed(2)}>
          <Slider label="Onset threshold" min={0.1} max={0.9} step={0.05} value={o.onset} onChange={(v) => set({ onset: v })} />
        </Param>
        <Param label="Frame" value={o.frame.toFixed(2)}>
          <Slider label="Frame threshold" min={0.1} max={0.9} step={0.05} value={o.frame} onChange={(v) => set({ frame: v })} />
        </Param>
        <Param label="Min note" value={`${o.minNote} ms`}>
          <Slider label="Minimum note length" min={20} max={300} step={2} value={o.minNote} onChange={(v) => set({ minNote: v })} />
        </Param>
        <Param label="Bends">
          <Toggle label="Pitch bends" checked={o.bends} onChange={(v) => set({ bends: v })} />
        </Param>
      </div>
      <div className="mt-3 flex justify-between gap-2 border-t border-line-dark pt-3">
        <AppButton size="sm" onClick={() => set(MIDI_DEFAULTS)}>
          Reset
        </AppButton>
        {onRerun ? (
          <AppButton size="sm" tone="solid" onClick={onRerun} disabled={busy}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
            Re-run
          </AppButton>
        ) : null}
      </div>
    </Pop>
  );
}

function Inspector() {
  const job = useWorkspace((s) => (s.selected ? s.jobs[s.selected] : undefined));
  const focus = useWorkspace((s) => s.focusStem);
  const time = useWorkspace((s) => s.time);
  const setFocusStem = useWorkspace((s) => s.setFocusStem);
  const midiState = useWorkspace((s) => s.midi);
  const transcribed = Object.keys(job?.midi ?? {});
  const stem = focus && transcribed.includes(focus) ? focus : transcribed[0];
  const stamp = stem ? job?.midi?.[stem]?.created_at : undefined;
  const busy = job && stem ? midiState[`${job.id}:${stem}`]?.status === "running" : false;
  const [notes, setNotes] = useState<MidiNote[] | null>(null);
  const jobId = job?.id;

  useEffect(() => {
    if (!jobId || !stem) {
      setNotes(null);
      return;
    }
    let alive = true;
    fetchMidi(jobId === DEMO_JOB_ID ? demoMidiUrl(stem) : midiFileUrl(jobId, stem))
      .then((m) => alive && setNotes(m.notes))
      .catch(() => alive && setNotes([]));
    return () => {
      alive = false;
    };
  }, [jobId, stem, stamp]);

  const r = job?.result;
  const o = job?.options;
  const meta = job && stem ? job.midi[stem] : undefined;

  return (
    <Tabs defaultValue="midi" className="flex h-full flex-col">
      <TabsList className="h-11 shrink-0">
        <TabsTrigger value="midi">MIDI</TabsTrigger>
        <TabsTrigger value="media">Lyrics</TabsTrigger>
        <TabsTrigger value="info">Details</TabsTrigger>
      </TabsList>
      <TabsContent value="media" className="min-h-0 flex-1 outline-none">
        {job?.id === DEMO_JOB_ID ? <p className="p-3 text-[12px] text-cream-100/60">Original synthesized demo. Upload your own audio for analysis and transcription.</p> : job?.status === "done" ? <MediaPanel jobId={job.id} duration={r?.duration ?? 0} time={time} /> : <p className="p-3 text-[12.5px] text-cream-100/45">Finish a job first.</p>}
      </TabsContent>
      <TabsContent value="midi" className="flex min-h-0 flex-1 flex-col outline-none">
        {!job || job.status !== "done" ? (
          <p className="p-3 text-[12.5px] text-cream-100/45">Finish a job, then press the wand on a stem.</p>
        ) : !stem ? (
          <div className="flex items-center justify-between gap-2 p-3">
            <p className="flex items-center gap-2 text-[12.5px] text-cream-100/45">
              <Wand2 className="h-3.5 w-3.5" /> Nothing transcribed yet.
            </p>
            <MidiSettings />
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2 px-3 py-2">
              <Select label="Transcribed stem" value={stem} onValueChange={setFocusStem} className="w-36" options={transcribed.map((s) => ({ value: s, label: s, hint: `${job.midi[s].notes} notes` }))} />
              <div className="flex items-center gap-1">
                {job.id !== DEMO_JOB_ID ? <MidiSettings onRerun={() => void runTranscribe(job.id, stem)} busy={busy} /> : null}
                <a href={job.id === DEMO_JOB_ID ? demoMidiUrl(stem) : midiFileUrl(job.id, stem, true)} className="inline-flex h-8 items-center gap-1.5 rounded-control border border-line-dark-strong px-2.5 text-[12px] hover:bg-white/[0.05]">
                  <Download className="h-3.5 w-3.5" /> .mid
                </a>
              </div>
            </div>
            <div className="min-h-[220px] flex-1 px-2 pb-2">
              {notes === null ? <p className="p-2 text-[12px] text-cream-100/45">Loading notes</p> : <PianoRoll notes={notes} duration={r?.duration ?? 0} time={time} color={colorFor(stem)} label={`${stem} MIDI`} />}
            </div>
            <p className="tnum border-t border-line-dark px-3 py-2 font-mono text-[10.5px] text-cream-100/40">
              {meta?.model ?? "MIDI"} · {meta?.notes} notes · {meta?.seconds}s{meta?.options ? ` · onset ${meta.options.onset} · frame ${meta.options.frame}${meta.options.pitch_bends ? " · bends" : ""}` : ""}
            </p>
          </>
        )}
      </TabsContent>
      <TabsContent value="info" className="thin-scroll min-h-0 flex-1 overflow-y-auto outline-none">
        {job ? (
          <dl className="tnum grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 gap-y-2 p-3 font-mono text-[11.5px]">
            {(
              [
                ["id", job.id],
                ["status", job.status],
                ["model", job.model],
                ["device", job.device],
                ["isolate", o?.two_stems ?? "all stems"],
                ["passes", o ? `${o.shifts}×` : "1×"],
                ["overlap", o ? String(o.overlap) : "0.25"],
                ["range", o && (o.start != null || o.end != null) ? `${formatTime(o.start ?? 0)} – ${o.end != null ? formatTime(o.end) : "end"}` : "full"],
                ["source", job.source.filename ?? job.source.url ?? "—"],
                ["duration", r ? `${r.duration}s${job.truncated ? " (truncated)" : ""}` : "—"],
                ["separation", r ? `${r.separation_seconds}s` : "—"],
                ["total", r ? `${r.total_seconds}s` : "—"],
                ["tempo", r?.bpm ? `${r.bpm} BPM · ${r.beats ?? 0} beats` : "—"],
                ["key", r?.key ? `${r.key} (${r.key_confidence})` : "—"],
                ["loudness", r?.lufs != null ? `${r.lufs} LUFS` : "—"],
                ["true peak", r?.peak_db != null ? `${r.peak_db} dBFS` : "—"],
              ] as [string, string][]
            ).map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-cream-100/40">{k}</dt>
                <dd className="truncate text-cream-100/80" title={v}>
                  {v}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="p-3 text-[12.5px] text-cream-100/45">No job selected.</p>
        )}
      </TabsContent>
    </Tabs>
  );
}

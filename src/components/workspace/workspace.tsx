"use client";

import {
  AlertTriangle,
  AudioLines,
  Brain,
  Check,
  Download,
  EyeOff,
  FileAudio,
  Link2,
  ListMusic,
  Loader2,
  MoreHorizontal,
  Pause,
  Pencil,
  Piano,
  Play,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { Group, Panel, Separator } from "react-resizable-panels";
import { colorFor, fetchMidi, type MidiNote } from "@/lib/audio";
import { cn, formatEta, formatTime } from "@/lib/shared";
import {
  createJob,
  DEMO_ID,
  deleteJob,
  getJob,
  midiFileUrl,
  peaksUrl,
  retryJob,
  stemUrl,
  subscribeJob,
  transcribe,
  WorkerError,
  zipUrl,
  type Job,
} from "@/lib/worker-client";
import { PianoRoll } from "../audio/piano-roll";
import { StemPlayer } from "../audio/stem-player";
import { Waveform } from "../audio/waveform";
import { AppTopBar, useWorkerHealth } from "../app/top-bar";
import { AppButton, ContextActions, Dot, IconButton, Menu, Modal, Progress, Segmented, Select, Slider, Tabs, TabsContent, TabsList, TabsTrigger, type MenuAction } from "../kit";
import { useWorkspace, type Tab } from "./store";
import { LyricsPanel } from "./lyrics-panel";
import { MetadataPanel } from "./metadata-panel";
import { BrowserMidi } from "./browser-midi";
import { BrowserStems } from "./browser-stems";
import { ShimmerText } from "@/components/shimmer-text";

const FALLBACK_MODELS = [
  { id: "htdemucs_ft", label: "4 stems · fine-tuned", stems: [] as string[] },
  { id: "htdemucs", label: "4 stems · fast", stems: [] as string[] },
  { id: "htdemucs_6s", label: "6 stems · guitar + piano", stems: [] as string[] },
];
const FINAL = new Set(["done", "error", "cancelled"]);
const STAGE: Record<string, string> = { queued: "Queued", preparing: "Preparing", downloading: "Downloading", normalizing: "Normalising", separating: "Separating", analyzing: "Analysing", finishing: "Finishing", done: "Done", error: "Failed", cancelled: "Cancelled" };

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
      if (!s.selected && s.history[0]) s.select(s.history[0].id);
      if (!s.history.length) void getJob(DEMO_ID).then(s.addJob);
    });
    fetch("/api/me/jobs", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) return;
        const j = (await r.json()) as { data: { id: string; name: string; model: string; createdAt: number }[] };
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
          <Panel defaultSize="21%" minSize="15%" maxSize="34%">
            <JobsPanel />
          </Panel>
          <Separator className="splitter splitter-v" />
          <Panel defaultSize="53%" minSize="34%">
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

function PanelHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-line-dark px-3">
      <h2 className="font-mono text-eyebrow uppercase text-cream-100/50">{title}</h2>
      <div className="flex items-center gap-1">{children}</div>
    </div>
  );
}

/* ---------------------------------------------------------------- jobs */

function statusTone(job?: Job, missing?: boolean): "ok" | "warn" | "bad" | "idle" {
  if (missing) return "idle";
  if (!job) return "idle";
  if (job.status === "done") return "ok";
  if (job.status === "error") return "bad";
  return "warn";
}

function JobsPanel() {
  const router = useRouter();
  const { history, jobs, missing, selected, select, forget, renameJob, account } = useWorkspace();
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [q, setQ] = useState("");
  const finished = (id: string) => missing[id] || jobs[id]?.status === "done" || jobs[id]?.status === "error";

  const remove = async (id: string) => {
    try {
      await deleteJob(id);
    } catch {
      /* already gone on the worker */
    }
    forget(id);
    if (account) void fetch(`/api/me/jobs?id=${id}`, { method: "DELETE" });
  };

  const clearFinished = () => {
    for (const ref of history) if (finished(ref.id)) void remove(ref.id);
  };

  const actions = (id: string, name: string): MenuAction[] => [
    { label: "Open", icon: <AudioLines className="h-3.5 w-3.5" />, onSelect: () => select(id) },
    { label: "Rename", icon: <Pencil className="h-3.5 w-3.5" />, onSelect: () => setRenaming({ id, name }) },
    { label: "Open in Studio", icon: <SlidersHorizontal className="h-3.5 w-3.5" />, disabled: jobs[id]?.status !== "done", onSelect: () => router.push(`/studio?job=${id}`) },
    {
      label: "Download",
      icon: <Download className="h-3.5 w-3.5" />,
      children: [
        { label: "Stems · WAV zip", disabled: jobs[id]?.status !== "done", onSelect: () => window.open(zipUrl(id, "wav", "stems"), "_self") },
        { label: "Stems · MP3 zip", disabled: jobs[id]?.status !== "done", onSelect: () => window.open(zipUrl(id, "mp3", "stems"), "_self") },
        { label: "MIDI zip", disabled: !Object.keys(jobs[id]?.midi ?? {}).length, onSelect: () => window.open(zipUrl(id, "wav", "midi"), "_self") },
      ],
    },
    "separator",
    { label: jobs[id] && !FINAL.has(jobs[id].status) ? "Cancel" : "Remove", icon: <Trash2 className="h-3.5 w-3.5" />, danger: true, onSelect: () => void remove(id) },
  ];

  const shown = q.trim() ? history.filter((h) => h.name.toLowerCase().includes(q.trim().toLowerCase())) : history;

  return (
    <div className="flex h-full flex-col">
      <PanelHeader title={`Jobs${history.length ? ` · ${history.length}` : ""}`}>
        <IconButton label="Clear finished" onClick={clearFinished} disabled={!history.some((h) => finished(h.id))}>
          <Trash2 className="h-4 w-4" />
        </IconButton>
        <IconButton label="New job" onClick={() => select(null)}>
          <Plus className="h-4 w-4" />
        </IconButton>
      </PanelHeader>
      {history.length > 2 ? (
        <label className="relative mx-1.5 mt-1.5 block">
          <span className="sr-only">Search jobs</span>
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-cream-100/40" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="h-7 w-full rounded-control bg-white/[0.04] pl-7 pr-2 text-[12.5px] outline-none placeholder:text-cream-100/35 focus-visible:ring-1 focus-visible:ring-ember-400" />
        </label>
      ) : null}
      {history.length === 0 ? (
        <p className="px-3 py-4 text-[12.5px] text-cream-100/45">No jobs yet.</p>
      ) : shown.length === 0 ? (
        <p className="px-3 py-4 text-[12.5px] text-cream-100/45">No matches.</p>
      ) : (
        <ul className="thin-scroll flex-1 overflow-y-auto p-1.5">
          {shown.map((ref) => {
            const job = jobs[ref.id];
            const gone = missing[ref.id];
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
                        {gone ? "expired" : job && !FINAL.has(job.status) ? `${STAGE[job.stage] ?? job.stage} ${Math.round(job.progress * 100)}%` : ref.model}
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
          Saved in this browser. <Link href="/login?next=/workspace" className="underline underline-offset-2 hover:text-cream-100">Log in</Link> to sync.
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
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && save()}
        aria-label="Name"
        className="field field-dark h-9 text-[13px]"
      />
    </Modal>
  );
}

/* --------------------------------------------------------------- input */

function InputPanel() {
  const health = useWorkspace((s) => s.health);
  const addJob = useWorkspace((s) => s.addJob);
  const account = useWorkspace((s) => s.account);
  const models = health?.models?.length ? health.models : FALLBACK_MODELS;
  const [mode, setMode] = useState<"file" | "url">("file");
  const [model, setModel] = useState("htdemucs_ft");
  const [files, setFiles] = useState<File[]>([]);
  const [url, setUrl] = useState("");
  const [shifts, setShifts] = useState("1");
  const [overlap, setOverlap] = useState("0.25");
  const [two, setTwo] = useState("off");
  const [drag, setDrag] = useState(false);
  const [upload, setUpload] = useState<{ busy: boolean; progress: number; error: string | null; step?: string }>({ busy: false, progress: 0, error: null });
  const offline = !health;
  const urlBlocked = mode === "url" && (!health || !health.ytdlp);
  const inputs = mode === "file" ? files.map((f) => ({ file: f })) : [{ url: url.trim() }];
  const ready = !offline && !upload.busy && (mode === "file" ? files.length > 0 : /^https?:\/\//.test(url.trim()) && !urlBlocked);

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDrag(false);
    const dropped = Array.from(e.dataTransfer.files ?? []);
    if (dropped.length) setFiles((prev) => [...prev, ...dropped]);
  };

  const submit = async () => {
    setUpload({ busy: true, progress: 0, error: null, step: `0 / ${inputs.length}` });
    for (let i = 0; i < inputs.length; i++) {
      setUpload((u) => ({ ...u, progress: 0, step: `${i + 1} / ${inputs.length}` }));
      try {
        const job = await createJob({ ...inputs[i], model, shifts: Number(shifts), overlap: Number(overlap), twoStems: two === "off" ? undefined : two }, (p) => setUpload((u) => ({ ...u, progress: p })));
        addJob(job);
        if (account) void fetch("/api/me/jobs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: job.id, name: job.name, model: job.model }) });
      } catch (e) {
        setUpload({ busy: false, progress: 0, error: `${inputs.length > 1 ? `${i + 1} / ${inputs.length} — ` : ""}${e instanceof Error ? e.message : "Upload failed."}` });
        return;
      }
    }
    setFiles([]);
    setUrl("");
    setUpload({ busy: false, progress: 0, error: null });
  };

  return (
    <div className="flex h-full flex-col">
      <PanelHeader title="New job" />
      <div className="thin-scroll flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-xl">
          {offline ? (
            <div role="alert" className="mb-5 flex gap-3 border-l border-amber-400 pl-3 text-[13px] text-cream-100/80">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <p>
                AI separation needs your local CPU worker. Browser Studio and the demo work without it. <code className="font-mono text-[12px]">docker compose up</code> or{" "}
                <code className="font-mono text-[12px]">worker/scripts/dev.sh start</code>.{" "}
                <Link href="/docs/self-hosting" className="underline underline-offset-2">
                  Guide
                </Link>
              </p>
            </div>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Segmented
              label="Source"
              value={mode}
              onValueChange={(v) => setMode(v as "file" | "url")}
              options={[
                { value: "file", label: "File" },
                { value: "url", label: "URL" },
              ]}
            />
            <Select label="Model" value={model} onValueChange={setModel} className="w-56" options={models.map((m) => ({ value: m.id, label: m.id, hint: m.label }))} />
          </div>

          {mode === "file" ? (
            <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={onDrop} className={cn("mt-4 rounded-panel border border-dashed transition-colors", drag ? "border-ember-400 bg-ember-400/[0.05]" : "border-line-dark-strong")}>
              <label className={cn("flex cursor-pointer flex-col items-center justify-center gap-3 px-6 text-center hover:bg-white/[0.03]", files.length ? "min-h-[120px]" : "min-h-[220px]")}>
                <input type="file" multiple className="sr-only" accept="audio/*,video/*,.flac,.m4a,.ogg,.opus,.wav,.mp3,.aac,.aiff,.webm,.mp4" onChange={(e) => setFiles((prev) => [...prev, ...Array.from(e.target.files ?? [])])} />
                <FileAudio className="h-6 w-6 text-cream-100/60" />
                <span className="text-[13.5px] text-cream-100/80">{files.length ? "Add more" : "Drop audio or browse"}</span>
                <span className="tnum text-[11.5px] text-cream-100/40">
                  Any format ffmpeg reads{health ? ` · ${health.max_upload_mb} MB · ${Math.round(health.max_duration_seconds / 60)} min` : ""}
                </span>
              </label>
              {files.length ? (
                <ul className="border-t border-line-dark px-4 py-1.5">
                  {files.map((f, i) => (
                    <li key={`${f.name}-${i}`} className="flex items-center gap-2 border-b border-line-dark py-1.5 text-[13px] last:border-b-0">
                      <span className="truncate">{f.name}</span>
                      <span className="tnum ml-auto shrink-0 font-mono text-[11px] text-cream-100/45">{(f.size / 1048576).toFixed(1)} MB</span>
                      <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles((prev) => prev.filter((_, k) => k !== i))} className="grid h-6 w-6 shrink-0 place-items-center rounded text-cream-100/45 hover:bg-white/[0.06] hover:text-cream-50">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : (
            <div className="mt-4">
              <label className="relative block">
                <span className="sr-only">Audio URL</span>
                <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cream-100/45" />
                <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" className="field field-dark h-11 pl-9 text-[13.5px]" />
              </label>
              <p className="mt-2 text-[11.5px] text-cream-100/45">{urlBlocked ? "URL import is off on this worker (ENABLE_YTDLP=false)." : "yt-dlp downloads the audio on the worker."}</p>
            </div>
          )}

          <details className="mt-4 border-t border-line-dark pt-2">
            <summary className="flex h-8 items-center justify-between text-[12.5px] text-cream-100/70">
              <span className="flex items-center gap-1.5">
                <SlidersHorizontal className="h-3.5 w-3.5" /> Options
              </span>
              <span className="tnum font-mono text-[10.5px] text-cream-100/40">
                shifts {shifts} · overlap {overlap}
                {two !== "off" ? ` · ${two} + no_${two}` : ""}
              </span>
            </summary>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              <label className="grid gap-1 text-[11px] text-cream-100/55">
                Shifts
                <Select
                  label="Shifts"
                  value={shifts}
                  onValueChange={setShifts}
                  options={[
                    { value: "0", label: "0", hint: "fastest" },
                    { value: "1", label: "1", hint: "default" },
                    { value: "2", label: "2" },
                    { value: "4", label: "4", hint: "cleanest" },
                  ]}
                />
              </label>
              <label className="grid gap-1 text-[11px] text-cream-100/55">
                Overlap
                <Select
                  label="Overlap"
                  value={overlap}
                  onValueChange={setOverlap}
                  options={[
                    { value: "0.25", label: "0.25", hint: "default" },
                    { value: "0.5", label: "0.5" },
                    { value: "0.75", label: "0.75" },
                  ]}
                />
              </label>
              <label className="grid gap-1 text-[11px] text-cream-100/55">
                Two stems
                <Select
                  label="Two stems"
                  value={two}
                  onValueChange={setTwo}
                  options={[
                    { value: "off", label: "Off", hint: "all stems" },
                    { value: "vocals", label: "Vocals", hint: "+ no_vocals" },
                    { value: "drums", label: "Drums", hint: "+ no_drums" },
                    { value: "bass", label: "Bass", hint: "+ no_bass" },
                    { value: "other", label: "Other", hint: "+ no_other" },
                  ]}
                />
              </label>
            </div>
            <p className="mt-2 text-[11px] text-cream-100/40">More shifts, more passes. Overlap applies when shifts &gt; 0.</p>
          </details>

          {upload.busy ? (
            <div className="mt-4">
              <Progress value={upload.progress} indeterminate={mode === "url"} />
              <p className="tnum mt-1.5 font-mono text-[11px] text-cream-100/50">
                {mode === "file" ? `Uploading ${Math.round(upload.progress * 100)}%` : "Submitting"}
                {upload.step ? ` · ${upload.step}` : ""}
              </p>
            </div>
          ) : null}
          {upload.error ? (
            <p role="alert" className="mt-4 border-l border-[#f07272] pl-3 text-[13px] text-[#f3a4a4]">
              {upload.error}
            </p>
          ) : null}

          <AppButton tone="solid" className="mt-5 h-10 w-full text-[13px]" disabled={!ready} onClick={submit}>
            <Brain className="h-4 w-4" />
            {inputs.length > 1 ? `Queue ${inputs.length} files` : "Separate"}
          </AppButton>
          {mode === "file" && <BrowserMidi file={files.length === 1 ? files[0] : undefined} />}
          {mode === "file" && <BrowserStems file={files.length === 1 ? files[0] : undefined} />}
          <AppButton tone="ghost" className="mt-3 w-full" onClick={() => void getJob(DEMO_ID).then(addJob)}>Open bundled demo</AppButton>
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
        <p className="p-4 text-[13px] text-cream-100/60">This job expired on the worker. Remove it from the list and run it again.</p>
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

  const meta = [job.model, job.device?.toUpperCase(), r ? formatTime(r.duration) : null, r?.bpm ? `${r.bpm} BPM` : null, r?.key ?? null].filter(Boolean).join(" · ");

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
                { label: "Stems · WAV zip", onSelect: () => window.open(zipUrl(job.id, "wav", "stems"), "_self") },
                { label: "Stems · MP3 zip", onSelect: () => window.open(zipUrl(job.id, "mp3", "stems"), "_self") },
                { label: "MIDI zip", disabled: !Object.keys(job.midi ?? {}).length, onSelect: () => window.open(zipUrl(job.id, "wav", "midi"), "_self") },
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
              <ShimmerText>{STAGE[job.stage] ?? job.stage}</ShimmerText>
              {job.status === "queued" && job.position ? <span className="tnum text-cream-100/50"> · #{job.position} in queue</span> : null}
            </p>
            <p className="tnum font-mono text-[12px] text-cream-100/60">{Math.round(job.progress * 100)}%</p>
          </div>
          <Progress className="mt-2.5" value={job.progress} indeterminate={job.status === "queued"} />
          <p className="tnum mt-2 flex justify-between font-mono text-[11px] text-cream-100/45">
            <span>{job.detail ?? (job.status === "queued" ? "waiting for the worker" : "")}</span>
            <span>{job.stage === "separating" ? formatEta(job.eta_seconds) : ""}</span>
          </p>
          <AppButton
            className="mt-5"
            size="sm"
            onClick={async () => {
              await deleteJob(job.id).catch(() => undefined);
            }}
          >
            Cancel
          </AppButton>
        </div>
      ) : job.status === "error" ? (
        <div className="p-4 sm:p-6">
          <p role="alert" className="border-l border-[#f07272] pl-3 text-[13px] text-[#f3a4a4]">
            {job.error ?? "The job failed."}
          </p>
          <AppButton
            tone="outline"
            size="sm"
            className="mt-4"
            onClick={async () => {
              const j = await retryJob(job.id);
              upsert(j);
              subscribeJob(job.id, upsert);
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Retry
          </AppButton>
        </div>
      ) : job.status === "cancelled" ? (
        <p className="p-4 text-[13px] text-cream-100/60">Cancelled.</p>
      ) : (
        <StemsList job={job} />
      )}
    </div>
  );
}

/* --------------------------------------------------------------- stems */

function StemsList({ job }: { job: Job }) {
  const player = useMemo(() => new StemPlayer(), []);
  const [els, setEls] = useState<Record<string, HTMLAudioElement>>({});
  const [peaks, setPeaks] = useState<Record<string, number[]>>({});
  const [, force] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [allBusy, setAllBusy] = useState(false);
  const setTime = useWorkspace((s) => s.setTime);
  const time = useWorkspace((s) => s.time);
  const hidden = useWorkspace((s) => s.hidden);
  const all = useMemo(() => job.result?.stems ?? [], [job.result]);
  const stemKey = all.join(",");
  const stems = all.filter((s) => !hidden[`${job.id}:${s}`]);
  const rows = [...(hidden[`${job.id}:mix`] ? [] : ["mix"]), ...stems];
  const hiddenCount = all.length + 1 - rows.length;
  const duration = job.result?.duration ?? 0;
  const attached = useRef<Record<string, HTMLAudioElement>>({});

  useEffect(() => {
    const off = player.subscribe(() => force((n) => n + 1));
    let raf = 0;
    let last = -1;
    const loop = () => {
      const t = player.time;
      if (Math.abs(t - last) > 0.03) {
        last = t;
        setTime(t);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      off();
      cancelAnimationFrame(raf);
      player.destroy();
    };
  }, [player, setTime]);

  useEffect(() => {
    let alive = true;
    for (const s of ["mix", ...all]) {
      fetch(peaksUrl(job.id, s))
        .then((r) => r.json() as Promise<{ peaks: number[] }>)
        .then((j) => alive && setPeaks((p) => ({ ...p, [s]: j.peaks })))
        .catch(() => undefined);
    }
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job.id, stemKey]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [role='slider'], [role='menu'], [role='dialog']")) return;
      if (e.key === " ") {
        e.preventDefault();
        player.toggle();
      } else if (e.key === "ArrowRight") player.seek(player.time + 5);
      else if (e.key === "ArrowLeft") player.seek(player.time - 5);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [player]);

  const attach = useCallback(
    (name: string) => (el: HTMLAudioElement | null) => {
      if (!el || attached.current[name] === el) return;
      attached.current[name] = el;
      player.attach(name, el);
      if (name === "mix") player.setMix("mix", { volume: 0 });
      setEls((prev) => ({ ...prev, [name]: el }));
    },
    [player],
  );

  const transcribeAll = async () => {
    const { setMidi, upsert, midiOpts } = useWorkspace.getState();
    setAllBusy(true);
    for (const s of stems) {
      if (job.midi?.[s] || job.id === DEMO_ID) continue;
      const key = `${job.id}:${s}`;
      setMidi(key, { status: "running" });
      try {
        await transcribe(job.id, s, midiOpts);
        setMidi(key, { status: "done" });
      } catch (e) {
        setMidi(key, { status: "error", error: e instanceof Error ? e.message : "Transcription failed" });
      }
    }
    try {
      upsert(await getJob(job.id));
    } catch {
      /* job expired meanwhile */
    }
    setAllBusy(false);
  };

  const togglePick = (s: string) => setPicked((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]));
  const pending = stems.filter((s) => !job.midi?.[s]).length;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line-dark px-3">
        <button type="button" onClick={() => player.toggle()} aria-label={player.playing ? "Pause" : "Play"} className="grid h-8 w-8 place-items-center rounded-full bg-cream-100 text-ink-900 transition-transform hover:scale-[1.04]">
          {player.playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-px" />}
        </button>
        <span className="tnum font-mono text-[11px] text-cream-100/60">
          {formatTime(time)} / {formatTime(duration)}
        </span>
        <div className="ml-auto flex items-center gap-1">
          {picked.length ? (
            <Menu
              items={[
                { label: "WAV zip", onSelect: () => window.open(zipUrl(job.id, "wav", "stems", picked), "_self") },
                { label: "MP3 zip", onSelect: () => window.open(zipUrl(job.id, "mp3", "stems", picked), "_self") },
              ]}
              trigger={
                <AppButton tone="outline" size="sm">
                  <Download className="h-3.5 w-3.5" />
                  {picked.length}
                </AppButton>
              }
            />
          ) : null}
          <AppButton size="sm" onClick={() => void transcribeAll()} disabled={allBusy || pending === 0} aria-label="Transcribe every stem to MIDI">
            {allBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
            All MIDI
          </AppButton>
        </div>
      </div>
      <ul className="thin-scroll flex-1 divide-y divide-line-dark overflow-y-auto">
        {rows.map((s, i) => (
          <StemRow key={s} job={job} stem={s} original={s === "mix"} index={i} player={player} media={els[s] ?? null} peaks={peaks[s] ?? null} duration={duration} picked={picked.includes(s)} onPick={() => togglePick(s)} />
        ))}
      </ul>
      {hiddenCount ? (
        <button
          type="button"
          onClick={() => ["mix", ...all].forEach((s) => useWorkspace.getState().setHidden(`${job.id}:${s}`, false))}
          className="border-t border-line-dark px-3 py-2 text-left text-[11.5px] text-cream-100/45 hover:text-cream-100"
        >
          Show {hiddenCount} hidden
        </button>
      ) : null}
      {["mix", ...all].map((s) => (
        <audio key={s} ref={attach(s)} src={stemUrl(job.id, s, "mp3")} preload="auto" className="hidden" />
      ))}
    </div>
  );
}

function StemRow({ job, stem, original, index, player, media, peaks, duration, picked, onPick }: { job: Job; stem: string; original: boolean; index: number; player: StemPlayer; media: HTMLAudioElement | null; peaks: number[] | null; duration: number; picked: boolean; onPick: () => void }) {
  const router = useRouter();
  const key = `${job.id}:${stem}`;
  const label = useWorkspace((s) => s.labels[key]) ?? (original ? "Original" : stem.replace(/_/g, " "));
  const midi = useWorkspace((s) => s.midi[key]);
  const midiOpts = useWorkspace((s) => s.midiOpts);
  const { setLabel, setHidden, setMidi, setFocusStem, upsert, setTab } = useWorkspace.getState();
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [opts, setOpts] = useState(false);
  const mix = player.getMix(stem);
  const color = colorFor(stem, index);
  const done = !original && (Boolean(job.midi?.[stem]) || midi?.status === "done");

  const runMidi = async () => {
    setOpts(false);
    setMidi(key, { status: "running" });
    try {
      await transcribe(job.id, stem, midiOpts);
      setMidi(key, { status: "done" });
      setFocusStem(stem);
      upsert(await getJob(job.id));
    } catch (e) {
      setMidi(key, { status: "error", error: e instanceof Error ? e.message : "Transcription failed" });
    }
  };

  const playOnly = () => {
    for (const s of ["mix", ...(job.result?.stems ?? [])]) player.setMix(s, { soloed: s === stem, volume: s === stem ? 1 : player.getMix(s).volume });
    player.seek(player.time);
    void player.play();
  };

  const solo = () => player.setMix(stem, { soloed: !mix.soloed, volume: !mix.soloed && original ? 1 : mix.volume });

  const items: MenuAction[] = [
    { label: "Play solo", icon: <Play className="h-3.5 w-3.5" />, onSelect: playOnly },
    {
      label: "Download",
      icon: <Download className="h-3.5 w-3.5" />,
      children: [
        { label: "WAV", onSelect: () => window.open(stemUrl(job.id, stem, "wav", true), "_self") },
        { label: "MP3", onSelect: () => window.open(stemUrl(job.id, stem, "mp3", true), "_self") },
        { label: "MIDI", disabled: !done, onSelect: () => window.open(midiFileUrl(job.id, stem, true), "_self") },
      ],
    },
    { label: "Rename", icon: <Pencil className="h-3.5 w-3.5" />, onSelect: () => setRenaming({ id: key, name: label }) },
    ...(original
      ? []
      : [
          { label: done ? "Transcribe again" : "Transcribe to MIDI", icon: <Wand2 className="h-3.5 w-3.5" />, disabled: midi?.status === "running", onSelect: () => void runMidi() },
          { label: "Transcribe options", icon: <SlidersHorizontal className="h-3.5 w-3.5" />, onSelect: () => setOpts(true) },
        ]),
    { label: "Open in Studio", icon: <SlidersHorizontal className="h-3.5 w-3.5" />, onSelect: () => router.push(`/studio?job=${job.id}${original ? "" : `&focus=${stem}`}`) },
    "separator",
    { label: "Remove from view", icon: <EyeOff className="h-3.5 w-3.5" />, danger: true, onSelect: () => setHidden(key, true) },
  ];

  return (
    <li>
      <ContextActions items={items}>
        <div tabIndex={0} aria-label={`${label} ${original ? "mix" : "stem"}`} className="grid gap-2 px-3 py-2.5 outline-none focus-visible:bg-white/[0.03] sm:grid-cols-[1.25rem_8.5rem_minmax(0,1fr)] sm:items-center sm:gap-3">
          <input type="checkbox" checked={picked} onChange={onPick} aria-label={`Select ${label} for download`} className="h-3.5 w-3.5 justify-self-start accent-[#e0603f]" />
          <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-start">
            <button type="button" onClick={() => setFocusStem(stem)} className="flex min-w-0 items-center gap-2 text-left text-[13px] capitalize">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
              <span className="truncate">{label}</span>
            </button>
            <div className="flex items-center gap-0.5">
              <button type="button" aria-pressed={mix.muted} aria-label={`Mute ${label}`} onClick={() => player.setMix(stem, { muted: !mix.muted })} className={cn("h-6 w-6 rounded-[5px] border text-[10px] font-semibold transition-colors", mix.muted ? "border-amber-400/60 bg-amber-400/15 text-amber-200" : "border-line-dark-strong text-cream-100/55 hover:bg-white/[0.05]")}>
                M
              </button>
              <button type="button" aria-pressed={mix.soloed} aria-label={`Solo ${label}`} onClick={solo} className={cn("h-6 w-6 rounded-[5px] border text-[10px] font-semibold transition-colors", mix.soloed ? "border-emerald-400/60 bg-emerald-400/15 text-emerald-200" : "border-line-dark-strong text-cream-100/55 hover:bg-white/[0.05]")}>
                S
              </button>
              {original ? null : (
                <IconButton
                  label={midi?.status === "running" ? "Transcribing" : done ? "MIDI ready — show" : midi?.status === "error" ? `Failed: ${midi.error}` : "Transcribe to MIDI"}
                  className="h-6 w-6"
                  onClick={() => {
                    if (done) {
                      setFocusStem(stem);
                      setTab("midi");
                    } else void runMidi();
                  }}
                  disabled={midi?.status === "running"}
                >
                  {midi?.status === "running" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : done ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Wand2 className={cn("h-3.5 w-3.5", midi?.status === "error" && "text-[#f07272]")} />}
                </IconButton>
              )}
              <Menu items={items} trigger={<button type="button" aria-label={`More for ${label}`} className="grid h-6 w-6 place-items-center rounded-md text-cream-100/50 hover:bg-white/[0.06] hover:text-cream-50"><MoreHorizontal className="h-3.5 w-3.5" /></button>} />
            </div>
            <div className="hidden w-full sm:block">
              <Slider label={`${label} gain`} value={mix.volume} onChange={(v) => player.setMix(stem, { volume: v })} />
            </div>
          </div>
          <Waveform label={label} media={media} peaks={peaks} duration={duration} color={color} height={44} onSeek={(t) => player.seek(t)} />
        </div>
      </ContextActions>
      <RenameDialog value={renaming} onClose={() => setRenaming(null)} onSave={(v) => setLabel(key, v)} title="Rename stem" />
      <Modal
        open={opts}
        onOpenChange={setOpts}
        title="Transcribe options"
        footer={
          <>
            <AppButton onClick={() => setOpts(false)}>Cancel</AppButton>
            <AppButton tone="solid" onClick={() => void runMidi()}>
              Transcribe
            </AppButton>
          </>
        }
      >
        <div className="grid gap-4">
          {([["Onset", "onset", 0.1, 0.9, 0.05], ["Frame", "frame", 0.1, 0.9, 0.05], ["Min length", "minLen", 20, 200, 5]] as const).map(([l, k, min, max, step]) => (
            <div key={k} className="grid gap-1 text-[11.5px] text-cream-100/60">
              <span className="flex justify-between">
                <span>{l}</span>
                <span className="tnum font-mono text-cream-100/80">{k === "minLen" ? `${midiOpts[k]} ms` : midiOpts[k].toFixed(2)}</span>
              </span>
              <Slider label={l} min={min} max={max} step={step} value={midiOpts[k]} onChange={(v) => useWorkspace.getState().setMidiOpts({ ...midiOpts, [k]: v })} />
            </div>
          ))}
        </div>
      </Modal>
    </li>
  );
}

/* ----------------------------------------------------------- inspector */

function Inspector() {
  const job = useWorkspace((s) => (s.selected ? s.jobs[s.selected] : undefined));
  const focus = useWorkspace((s) => s.focusStem);
  const time = useWorkspace((s) => s.time);
  const setFocusStem = useWorkspace((s) => s.setFocusStem);
  const transcribed = Object.keys(job?.midi ?? {});
  const stem = focus && transcribed.includes(focus) ? focus : transcribed[0];
  const [notes, setNotes] = useState<MidiNote[] | null>(null);

  useEffect(() => {
    if (!job || !stem) {
      setNotes(null);
      return;
    }
    let alive = true;
    setNotes(null);
    fetchMidi(midiFileUrl(job.id, stem))
      .then((m) => alive && setNotes(m.notes))
      .catch(() => alive && setNotes([]));
    return () => {
      alive = false;
    };
  }, [job, stem, job?.midi?.[stem ?? ""]?.created_at]);

  return (
    <Tabs defaultValue="midi" className="flex h-full flex-col">
      <TabsList className="h-11 shrink-0">
        <TabsTrigger value="midi">MIDI</TabsTrigger>
        <TabsTrigger value="lyrics">Lyrics</TabsTrigger>
        <TabsTrigger value="info">Details</TabsTrigger>
      </TabsList>
      <TabsContent value="midi" className="flex min-h-0 flex-1 flex-col outline-none">
        {!job || job.status !== "done" ? (
          <p className="p-3 text-[12.5px] text-cream-100/45">Finish a job, then press the wand on a stem.</p>
        ) : !stem ? (
          <p className="flex items-center gap-2 p-3 text-[12.5px] text-cream-100/45">
            <Wand2 className="h-3.5 w-3.5" /> Nothing transcribed yet.
          </p>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2 px-3 py-2">
              <Select label="Transcribed stem" value={stem} onValueChange={setFocusStem} className="w-36" options={transcribed.map((s) => ({ value: s, label: s, hint: `${job.midi[s].notes} notes` }))} />
              <a href={midiFileUrl(job.id, stem, true)} className="inline-flex h-8 items-center gap-1.5 rounded-control border border-line-dark-strong px-2.5 text-[12px] hover:bg-white/[0.05]">
                <Download className="h-3.5 w-3.5" /> .mid
              </a>
            </div>
            <div className="min-h-[220px] flex-1 px-2 pb-2">
              {notes === null ? <p className="p-2 text-[12px] text-cream-100/45">Loading notes</p> : <PianoRoll notes={notes} duration={job.result?.duration ?? 0} time={time} color={colorFor(stem)} label={`${stem} MIDI`} />}
            </div>
            <p className="tnum border-t border-line-dark px-3 py-2 font-mono text-[10.5px] text-cream-100/40">
              {job.id === DEMO_ID ? "Authored demo MIDI" : "Basic Pitch"} · {job.midi[stem].notes} notes · {job.midi[stem].seconds}s
            </p>
          </>
        )}
      </TabsContent>
      <TabsContent value="lyrics" className="min-h-0 flex-1 outline-none">
        {job ? <LyricsPanel jobId={job.id} /> : <p className="p-3 text-[12.5px] text-cream-100/45">Finish a job first.</p>}
      </TabsContent>
      <TabsContent value="info" className="thin-scroll min-h-0 flex-1 overflow-y-auto outline-none">
        {job ? (
          <div className="grid gap-3 p-3">
            <MetadataPanel jobId={job.id} />
            <dl className="tnum grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 gap-y-2 font-mono text-[11.5px]">
            {[
              ["id", job.id],
              ["status", job.status],
              ["model", job.model],
              ["options", job.options ? `shifts ${job.options.shifts} · overlap ${job.options.overlap}${job.options.two_stems ? ` · ${job.options.two_stems} + no_${job.options.two_stems}` : ""}` : "defaults"],
              ["device", job.device],
              ["source", job.source.filename ?? job.source.url ?? "—"],
              ["duration", job.result ? `${job.result.duration}s${job.truncated ? " (truncated)" : ""}` : "—"],
              ["separation", job.result ? `${job.result.separation_seconds}s` : "—"],
              ["total", job.result ? `${job.result.total_seconds}s` : "—"],
              ["tempo", job.result?.bpm ? `${job.result.bpm} BPM` : "—"],
              ["key", job.result?.key ? `${job.result.key} (${job.result.key_confidence})` : "—"],
            ].map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-cream-100/40">{k}</dt>
                <dd className="truncate text-cream-100/80" title={String(v)}>
                  {v}
                </dd>
              </div>
            ))}
            </dl>
          </div>
        ) : (
          <p className="p-3 text-[12.5px] text-cream-100/45">No job selected.</p>
        )}
      </TabsContent>
    </Tabs>
  );
}

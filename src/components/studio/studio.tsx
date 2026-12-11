"use client";

import {
  ChevronDown,
  Copy,
  Download,
  FilePlus2,
  FileUp,
  Flag,
  FolderOpen,
  Loader2,
  Maximize2,
  Minus,
  Pause,
  Pencil,
  Play,
  Plus,
  Redo2,
  Repeat,
  Save,
  Scissors,
  SkipBack,
  Timer,
  Trash2,
  Undo2,
  Wand2,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Group, Panel, Separator } from "react-resizable-panels";
import { colorFor, downloadBlob, encodeWav, fetchMidi, parseMidi, safeFilename, TRACK_PALETTE, writeMidi } from "@/lib/audio";
import { cn, formatClock } from "@/lib/shared";
import { convertToMp3, getJob, midiFileUrl, stemUrl } from "@/lib/worker-client";
import { MidiEditor } from "./midi-editor";
import { AppTopBar, useWorkerHealth } from "../app/top-bar";
import { AppButton, IconButton, Knob, Menu, Modal, Param, Segmented, Select, Sheet, Slider, Tabs, TabsContent, TabsList, TabsTrigger, Tip, Toggle } from "../kit";
import { VisualizerPanel, type VizSource } from "@/components/audio/visualizer";
import { StudioEngine } from "./engine";
import { demoMidiUrl, demoStudioProject, demoStemUrl } from "@/lib/demo-tracks";
import { Timeline } from "./timeline";
import { emptyProject, findClip, gridSeconds, newClip, newTrack, normalizeProject, ops, PLUGIN_IDS, PLUGIN_LABELS, projectEnd, useStudio, type Clip, type Project, type Snap, type Track, type Wave } from "./store";

/** Adapter so the Visualiser reads the master bus without re-rendering the app. */
function studioViz(engine: StudioEngine): VizSource {
  return {
    spectrum: () => engine.spectrum() ?? null,
    wave: () => engine.wave(),
    levels: () => engine.levels(),
    playing: () => engine.playing,
  };
}

function useMedia(q: string) {
  const [m, setM] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setM(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [q]);
  return m;
}

const structure = (p: Project) => JSON.stringify([p.bpm, p.loop, p.metronome, p.tracks.map((t) => [t.id, t.wave, t.clips])]);
const safeName = (s: string) => safeFilename(s);
const formatBars = (t: number, bpm: number) => {
  const beats = Math.max(0, t) / (60 / bpm);
  return `${Math.floor(beats / 4) + 1}.${Math.floor(beats % 4) + 1}.${Math.floor((beats % 1) * 4) + 1}`;
};
const db = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)} dB`;

type ExportOpts = { format: "wav16" | "wav24" | "mp3"; range: "all" | "loop"; normalize: boolean };

/* Minimal spectrum visualiser straight from the master analyser. */
function Visualiser({ engine, className }: { engine: StudioEngine; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const bars = useRef<HTMLSpanElement[]>([]);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const spec = engine.spectrum();
      if (spec && ref.current) {
        const els = ref.current.children;
        for (let i = 0; i < els.length; i++) {
          const h = Math.round(spec[i % spec.length] * 100);
          (els[i] as HTMLElement).style.height = `${Math.max(2, h)}%`;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engine]);
  return (
    <div ref={ref} className={cn("viz", className)} role="img" aria-label="Master spectrum">
      {Array.from({ length: 28 }, (_, i) => (
        <span key={i} style={{ height: "2%" }} />
      ))}
    </div>
  );
}

export function StudioApp() {
  const health = useWorkerHealth(20000);
  const params = useSearchParams();
  const engine = useMemo(() => new StudioEngine(), []);
  const { project, commit, undo, redo, zoom, setZoom, selectedClip, selectedTrack, sources, setSource, message, say, select } = useStudio();
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [exp, setExp] = useState<ExportOpts>({ format: "wav16", range: "all", normalize: false });
  const [bars, setBars] = useState(false);
  const [, setLoadedTick] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const posRef = useRef<HTMLButtonElement>(null);
  const openRef = useRef<HTMLInputElement>(null);
  const barsRef = useRef(false);
  const taps = useRef<number[]>([]);
  const wide = useMedia("(min-width: 900px)");
  const headerWidth = wide ? 168 : 112;
  const imported = useRef(new Set<string>());

  useEffect(() => {
    barsRef.current = bars;
  }, [bars]);

  /* ---------- sources ---------- */
  const loadSource = useCallback(
    async (key: string, url: string, label: string) => {
      if (engine.buffers.has(key)) return;
      setSource(key, { url, label, status: "loading" });
      try {
        const target = url.startsWith("demo:") ? demoStemUrl(url.slice(5), "wav") : url;
        if (!target.startsWith("/demo/") && !target.startsWith("/api/worker/")) throw new Error("Unsupported source; import a local file instead.");
        const res = await fetch(target);
        if (!res.ok) throw new Error(res.status === 503 ? "Worker offline" : `HTTP ${res.status}`);
        const duration = await engine.load(key, await res.arrayBuffer());
        setSource(key, { url, label, status: "ready", duration });
        setLoadedTick((n) => n + 1);
      } catch (e) {
        setSource(key, { url, label, status: "error", error: e instanceof Error ? e.message : "Load failed" });
      }
    },
    [engine, setSource],
  );

  useEffect(() => {
    void Promise.resolve(useStudio.persist.rehydrate()).then(() => {
      const s = useStudio.getState();
      // Sample project: a fresh visitor lands in a playable session, not an empty timeline.
      if (s.project.tracks.length) return;
      const demo = demoStudioProject();
      s.live(() => demo);
      for (const t of demo.tracks) for (const c of t.clips) if (c.source) void loadSource(c.source, c.source, c.name);
      void fetchMidi(demoMidiUrl("bass"))
        .then((m) => {
          const st = useStudio.getState();
          const t = st.project.tracks.find((x) => x.kind === "midi");
          const clip = t?.clips[0];
          if (t && clip) st.commit((p) => ({ ...p, tracks: p.tracks.map((x) => (x.id === t.id ? { ...x, clips: [{ ...clip, notes: m.notes }] } : x)) }));
        })
        .catch(() => undefined);
    });
    return () => engine.dispose();
  }, [engine]);

  // Re-fetch remote sources referenced by a restored project.
  useEffect(() => {
    for (const t of project.tracks) for (const c of t.clips) if (c.kind === "audio" && c.source && !c.source.startsWith("local:") && !sources[c.source]) void loadSource(c.source, c.source, c.name);
  }, [project.tracks, sources, loadSource]);

  const importJob = useCallback(
    async (id: string) => {
      if (imported.current.has(id)) return;
      imported.current.add(id);
      setBusy("Importing");
      try {
        const job = await getJob(id);
        if (job.status !== "done" || !job.result) throw new Error(`Job is ${job.status}`);
        const r = job.result;
        const tracks: Track[] = r.stems.map((stem, i) => {
          const url = stemUrl(id, stem, "mp3");
          void loadSource(url, url, stem);
          return newTrack({ name: stem, kind: "audio", color: colorFor(stem, i), clips: [newClip({ kind: "audio", name: stem, duration: r.duration, source: url })] });
        });
        const midiStems = Object.keys(job.midi ?? {});
        for (const stem of midiStems) {
          const midi = await fetchMidi(midiFileUrl(id, stem));
          tracks.push(newTrack({ name: `${stem} midi`, kind: "midi", color: colorFor("midi"), mute: true, clips: [newClip({ kind: "midi", name: `${stem}.mid`, duration: Math.max(r.duration, midi.duration), notes: midi.notes })] }));
        }
        commit((p) => ({ ...p, name: p.tracks.length ? p.name : job.name, bpm: p.tracks.length ? p.bpm : Math.round(r.bpm ?? p.bpm), tracks: [...p.tracks, ...tracks] }));
        say(`Imported ${r.stems.length} stems${midiStems.length ? " + MIDI (muted)" : ""} · “${job.name}”`);
      } catch (e) {
        imported.current.delete(id);
        say(e instanceof Error ? `Import failed: ${e.message}` : "Import failed.");
      }
      setBusy(null);
    },
    [commit, loadSource, say],
  );

  useEffect(() => {
    const id = params.get("job");
    if (id && /^[a-f0-9]{12}$/.test(id)) void importJob(id);
    if (id === "dem0sampletrk") { const s = useStudio.getState(); if (!s.project.tracks.some((t) => t.clips.some((c) => c.source?.startsWith("demo:")))) s.commit(() => demoStudioProject()); }
  }, [params, importJob]);

  const importFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    for (const file of Array.from(files)) {
      try {
        if (/\.midi?$/i.test(file.name)) {
          const midi = parseMidi(await file.arrayBuffer());
          commit(ops.addTrack(newTrack({ name: file.name.replace(/\.midi?$/i, ""), kind: "midi", color: colorFor("midi"), clips: [newClip({ kind: "midi", name: file.name, duration: Math.max(1, midi.duration), notes: midi.notes })] })));
        } else {
          const key = `local:${file.name}:${file.size}`;
          setSource(key, { url: "", label: file.name, status: "loading" });
          const duration = await engine.load(key, await file.arrayBuffer());
          setSource(key, { url: "", label: file.name, status: "ready", duration });
          setLoadedTick((n) => n + 1);
          const state = useStudio.getState().project;
          // Re-link clips that already point at this file (restored session); otherwise add a new track.
          if (!state.tracks.some((t) => t.clips.some((c) => c.source === key))) {
            const color = TRACK_PALETTE[state.tracks.length % TRACK_PALETTE.length];
            commit(ops.addTrack(newTrack({ name: file.name.replace(/\.[^.]+$/, ""), kind: "audio", color, clips: [newClip({ kind: "audio", name: file.name, duration, source: key })] })));
          } else say(`Re-linked ${file.name}`);
        }
      } catch {
        say(`Couldn't decode ${file.name}.`);
      }
    }
  };

  /* ---------- session files ---------- */
  const saveSession = () => {
    const blob = new Blob([JSON.stringify({ app: "lyrista-studio", version: 2, project: useStudio.getState().project }, null, 1)], { type: "application/json" });
    downloadBlob(blob, `${safeName(project.name)}.lyrista.json`);
    say("Session saved.");
  };
  const openSession = async (file?: File) => {
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text()) as { project?: unknown };
      if (!raw.project) throw new Error("not a session file");
      const next = normalizeProject(raw.project);
      commit(() => next);
      say(`Opened “${next.name}”`);
    } catch {
      say("That isn't a Lyrista session file.");
    }
  };

  /* ---------- transport ---------- */
  const playPause = useCallback(async () => {
    await engine.resume();
    if (engine.playing) {
      engine.pause();
      setPlaying(false);
    } else {
      engine.play(useStudio.getState().project, engine.position);
      setPlaying(true);
    }
  }, [engine]);

  const seek = useCallback((t: number) => engine.seek(t), [engine]);

  // Reschedule on structural edits; mix-only edits update the live graph.
  const lastStructure = useRef("");
  useEffect(() => {
    engine.updateMix(project);
    const s = structure(project) + Object.keys(sources).length;
    if (s !== lastStructure.current) {
      lastStructure.current = s;
      if (engine.playing) engine.play(project, engine.position);
    }
  }, [project, engine, sources]);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const t = engine.position;
      const p = useStudio.getState().project;
      if (posRef.current) posRef.current.textContent = barsRef.current ? formatBars(t, p.bpm) : formatClock(t);
      const end = projectEnd(p);
      if (engine.playing && !p.loop.on && end && t > end + 0.3) {
        engine.pause();
        engine.seek(0);
        setPlaying(false);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engine]);

  const tap = () => {
    const now = performance.now();
    taps.current = [...taps.current.filter((t) => now - t < 2200), now].slice(-6);
    if (taps.current.length < 2) return;
    const gaps = taps.current.slice(1).map((t, i) => t - taps.current[i]);
    const bpm = Math.round(60000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length));
    if (bpm >= 30 && bpm <= 300) commit((p) => ({ ...p, bpm }));
  };

  const fit = () => {
    const el = scrollRef.current;
    const end = projectEnd(project);
    if (el && end) setZoom((el.clientWidth - headerWidth - 24) / end);
  };

  /* ---------- export ---------- */
  const doExport = async (what: "mix" | "track" | "tracks" | "midi") => {
    const p = useStudio.getState().project;
    const base = safeName(p.name);
    setExportOpen(false);
    if (what === "midi") {
      const tracks = p.tracks.filter((t) => t.kind === "midi").map((t) => ({ name: t.name, notes: t.clips.flatMap((c) => (c.notes ?? []).filter((n) => n.start < c.duration).map((n) => ({ ...n, start: c.start + n.start, end: c.start + Math.min(n.end, c.duration) }))) }));
      if (!tracks.some((t) => t.notes.length)) return say("No MIDI to export.");
      downloadBlob(writeMidi(tracks, p.bpm), `${base}.mid`);
      return say(`Exported ${base}.mid`);
    }
    const end = projectEnd(p);
    if (!end) return say("Nothing to export yet.");
    const ids: (string | undefined)[] = what === "mix" ? [undefined] : what === "track" ? [selectedTrack ?? undefined] : p.tracks.map((t) => t.id);
    if (what === "track" && !selectedTrack) return say("Select a track first.");
    const tail = p.tracks.some((t) => t.reverb > 0 || t.delay > 0) ? Math.min(6, p.fx.decay + 0.5) : 0.3;
    const range = exp.range === "loop" && p.loop.end > p.loop.start ? p.loop : null;
    const until = (range ? range.end : end) + tail;
    try {
      for (const [i, id] of ids.entries()) {
        const label = id ? p.tracks.find((t) => t.id === id)?.name : null;
        setBusy(`Rendering${ids.length > 1 ? ` ${i + 1}/${ids.length}` : ""}`);
        const buf = await engine.render(p, until, id);
        const wav = encodeWav(buf, { bits: exp.format === "wav24" ? 24 : 16, from: range?.start, to: range ? until : undefined, normalize: exp.normalize });
        const file = `${base}${label ? ` - ${safeName(label)}` : ""}`;
        if (exp.format === "mp3") {
          setBusy("Encoding MP3");
          downloadBlob(await convertToMp3(wav, `${file}.wav`), `${file}.mp3`);
        } else downloadBlob(wav, `${file}.wav`);
      }
      say(`Exported ${ids.length > 1 ? `${ids.length} files` : base} · ${exp.format === "mp3" ? "MP3" : exp.format === "wav24" ? "WAV 24-bit" : "WAV 16-bit"}${exp.normalize ? " · normalized" : ""}`);
    } catch (e) {
      say(exp.format === "mp3" ? `MP3 needs the worker (${e instanceof Error ? e.message : "failed"}). WAV works offline.` : `Render failed: ${e instanceof Error ? e.message : ""}`);
    }
    setBusy(null);
  };

  /* ---------- keyboard ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [role='menu'], [role='dialog'], [role='listbox'], [role='slider']")) return;
      const mod = e.metaKey || e.ctrlKey;
      const s = useStudio.getState();
      const clip = s.selectedClip;
      const k = e.key.toLowerCase();
      if (e.key === " ") {
        e.preventDefault();
        void playPause();
      } else if (e.key === "Enter" || e.key === "Home") engine.seek(0);
      else if (mod && k === "z") {
        e.preventDefault();
        if (e.shiftKey) s.redo();
        else s.undo();
      } else if (mod && k === "d" && clip) {
        e.preventDefault();
        s.commit(ops.duplicateClip(clip));
      } else if (mod && k === "s") {
        e.preventDefault();
        saveSession();
      } else if (mod) return;
      else if ((e.key === "Delete" || e.key === "Backspace") && clip) {
        s.commit(ops.deleteClip(clip));
        s.select(null);
      } else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && clip) {
        e.preventDefault();
        const found = findClip(s.project, clip);
        const g = gridSeconds(s.project.bpm, s.project.snap) || 0.05;
        if (found) s.commit(ops.moveClip(clip, found.clip.start + (e.key === "ArrowRight" ? g : -g)));
      } else if (k === "s" && clip) s.commit(ops.splitClip(clip, engine.position));
      else if (k === "q" && clip) s.commit(ops.quantizeClip(clip));
      else if (k === "l") s.commit((p) => ({ ...p, loop: { ...p.loop, on: !p.loop.on } }));
      else if (k === "m") s.commit(ops.addMarker(engine.position));
      else if (k === "c") s.commit((p) => ({ ...p, metronome: !p.metronome }));
      else if (e.key === "+" || e.key === "=") s.setZoom(s.zoom * 1.25);
      else if (e.key === "-") s.setZoom(s.zoom / 1.25);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, playPause]);

  const selection = findClip(project, selectedClip);
  const clipObj = selection?.clip;
  const hasLoop = project.loop.end > project.loop.start;

  /* ---------- panels ---------- */
  const sourcesPanel = <SourcesPanel onImportJob={importJob} onFiles={importFiles} />;

  const timeline = (
    <div ref={scrollRef} className="thin-scroll h-full overflow-auto bg-ink-950" onPointerDown={(e) => e.target === e.currentTarget && select(null)}>
      {project.tracks.length ? (
        <Timeline engine={engine} scrollRef={scrollRef} headerWidth={headerWidth} onSeek={seek} />
      ) : (
        <div className="grid h-full place-items-center p-6 text-center">
          <div>
            <p className="text-[13.5px] text-cream-100/70">Empty session.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Link href="/workspace" className="inline-flex h-8 items-center rounded-control border border-line-dark-strong px-3 text-[12.5px] hover:bg-white/[0.05]">
                Workspace
              </Link>
              <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-control bg-cream-100 px-3 text-[12.5px] font-medium text-ink-900">
                <FileUp className="h-3.5 w-3.5" /> Import files
                <input type="file" multiple accept="audio/*,.mid,.midi" className="sr-only" onChange={(e) => void importFiles(e.target.files)} />
              </label>
              <AppButton tone="outline" onClick={() => openRef.current?.click()}>
                <FolderOpen className="h-3.5 w-3.5" /> Open session
              </AppButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const bottom = (
    <Tabs defaultValue="mixer" className="flex h-full flex-col bg-ink-950">
      <TabsList className="h-10 shrink-0">
        <TabsTrigger value="mixer">Mixer</TabsTrigger>
        <TabsTrigger value="inspector">Inspector</TabsTrigger>
        <TabsTrigger value="roll">Piano roll</TabsTrigger>
        <TabsTrigger value="viz">Visualiser</TabsTrigger>
      </TabsList>
      <TabsContent value="mixer" className="min-h-0 flex-1 outline-none">
        <Mixer engine={engine} />
      </TabsContent>
      <TabsContent value="inspector" className="min-h-0 flex-1 outline-none">
        <Inspector />
      </TabsContent>
      <TabsContent value="viz" className="min-h-0 flex-1 overflow-y-auto p-2 outline-none">
        <VisualizerPanel source={studioViz(engine)} color="#f5c76a" height={240} />
      </TabsContent>
      <TabsContent value="roll" className="flex min-h-0 flex-1 flex-col outline-none">
        {clipObj?.kind === "midi" && clipObj.notes ? (
          <>
            <div className="flex shrink-0 items-center gap-1 border-b border-line-dark px-2 py-1">
              {[-12, -1, 1, 12].map((st) => (
                <AppButton key={st} size="sm" aria-label={`Transpose ${st > 0 ? "+" : ""}${st} semitones`} onClick={() => commit(ops.transposeClip(clipObj.id, st))} className="tnum font-mono">
                  {st > 0 ? "+" : ""}
                  {st}
                </AppButton>
              ))}
              <AppButton size="sm" onClick={() => commit(ops.quantizeClip(clipObj.id))}>
                <Wand2 className="h-3.5 w-3.5" /> Quantize
              </AppButton>
              <span className="tnum ml-auto font-mono text-[10.5px] text-cream-100/40">{clipObj.notes.length} notes</span>
            </div>
            <div className="min-h-0 flex-1 p-2">
              <MidiEditor clip={clipObj} bpm={project.bpm} color={selection?.track.color ?? "#ff7fb0"} />
            </div>
          </>
        ) : (
          <p className="p-3 text-[12.5px] text-cream-100/45">Select a MIDI clip.</p>
        )}
      </TabsContent>
    </Tabs>
  );

  return (
    <>
      <AppTopBar
        active="studio"
        health={health}
        center={
          <Menu
            align="start"
            trigger={
              <button type="button" aria-label="Session menu" className="flex h-8 min-w-0 items-center gap-1.5 rounded-control px-2 text-[12.5px] text-cream-100/75 hover:bg-white/[0.05]">
                <span className="max-w-[9rem] truncate sm:max-w-[16rem]">{project.name}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-60" />
              </button>
            }
            items={[
              { label: "New session", icon: <FilePlus2 className="h-3.5 w-3.5" />, onSelect: () => (commit(() => emptyProject()), engine.seek(0), say("New session.")) },
              { label: "Open…", icon: <FolderOpen className="h-3.5 w-3.5" />, onSelect: () => openRef.current?.click() },
              { label: "Save", icon: <Save className="h-3.5 w-3.5" />, shortcut: "Ctrl S", onSelect: saveSession },
              { label: "Rename", icon: <Pencil className="h-3.5 w-3.5" />, onSelect: () => setRenaming(true) },
              "separator",
              { label: "Add audio track", onSelect: () => commit(ops.addTrack(newTrack({ name: `Audio ${project.tracks.length + 1}`, kind: "audio", color: TRACK_PALETTE[project.tracks.length % TRACK_PALETTE.length] }))) },
              { label: "Add MIDI track", onSelect: () => commit(ops.addTrack(newTrack({ name: `MIDI ${project.tracks.length + 1}`, kind: "midi", color: colorFor("midi") }))) },
            ]}
          />
        }
      />
      <input ref={openRef} type="file" accept=".json,application/json" className="sr-only" aria-hidden tabIndex={-1} onChange={(e) => (void openSession(e.target.files?.[0]), (e.target.value = ""))} />

      {/* transport */}
      <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-line-dark bg-ink-950 px-2 py-1.5 sm:gap-1.5 sm:px-3">
        <IconButton label={playing ? "Pause (Space)" : "Play (Space)"} onClick={() => void playPause()} className="bg-cream-100 text-ink-900 hover:bg-cream-50 hover:text-ink-900">
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-px" />}
        </IconButton>
        <IconButton label="Return to start (Enter)" onClick={() => engine.seek(0)}>
          <SkipBack className="h-4 w-4" />
        </IconButton>
        <IconButton label="Loop (L) · Shift+drag the ruler" active={project.loop.on} onClick={() => commit((p) => ({ ...p, loop: { ...p.loop, on: !p.loop.on } }))}>
          <Repeat className="h-4 w-4" />
        </IconButton>
        <IconButton label="Metronome (C)" active={project.metronome} onClick={() => commit((p) => ({ ...p, metronome: !p.metronome }))}>
          <Timer className="h-4 w-4" />
        </IconButton>
        <button ref={posRef} type="button" onClick={() => setBars((b) => !b)} title="Toggle time / bars" aria-label="Position — toggle time or bars" className="tnum h-8 w-[4.8rem] rounded-control text-center font-mono text-[12px] text-cream-100/85 hover:bg-white/[0.05]">
          00:00.0
        </button>
        <div className="flex h-8 items-center rounded-control border border-line-dark-strong">
          <input
            type="number"
            min={30}
            max={300}
            value={project.bpm}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (v >= 30 && v <= 300) commit((p) => ({ ...p, bpm: v }));
            }}
            className="tnum h-full w-12 bg-transparent pl-2 font-mono text-[12px] outline-none"
            aria-label="Tempo in BPM"
          />
          <button type="button" onClick={tap} title="Tap tempo" className="h-full border-l border-line-dark px-2 font-mono text-[10px] uppercase tracking-[0.08em] text-cream-100/55 hover:bg-white/[0.06] hover:text-cream-50">
            Tap
          </button>
        </div>
        <Select
          label="Snap"
          value={project.snap}
          onValueChange={(v) => commit((p) => ({ ...p, snap: v as Snap }))}
          className="w-[5.2rem]"
          options={[
            { value: "off", label: "Free" },
            { value: "bar", label: "Bar" },
            { value: "1/4", label: "1/4" },
            { value: "1/8", label: "1/8" },
            { value: "1/16", label: "1/16" },
          ]}
        />
        <div className="flex items-center">
          <IconButton label="Zoom out (−)" onClick={() => setZoom(zoom / 1.25)}>
            <Minus className="h-4 w-4" />
          </IconButton>
          <IconButton label="Zoom in (+)" onClick={() => setZoom(zoom * 1.25)}>
            <Plus className="h-4 w-4" />
          </IconButton>
          <IconButton label="Fit" onClick={fit}>
            <Maximize2 className="h-3.5 w-3.5" />
          </IconButton>
        </div>
        <div className="hidden items-center sm:flex">
          <IconButton label="Undo (Ctrl+Z)" onClick={undo}>
            <Undo2 className="h-4 w-4" />
          </IconButton>
          <IconButton label="Redo (Shift+Ctrl+Z)" onClick={redo}>
            <Redo2 className="h-4 w-4" />
          </IconButton>
        </div>
        <div className="flex items-center">
          <IconButton label="Split (S)" disabled={!selectedClip} onClick={() => selectedClip && commit(ops.splitClip(selectedClip, engine.position))}>
            <Scissors className="h-4 w-4" />
          </IconButton>
          <IconButton label="Duplicate (Ctrl+D)" disabled={!selectedClip} onClick={() => selectedClip && commit(ops.duplicateClip(selectedClip))}>
            <Copy className="h-4 w-4" />
          </IconButton>
          <IconButton label="Delete" disabled={!selectedClip} onClick={() => selectedClip && (commit(ops.deleteClip(selectedClip)), select(null))}>
            <Trash2 className="h-4 w-4" />
          </IconButton>
          <IconButton label="Marker (M)" onClick={() => commit(ops.addMarker(engine.position))}>
            <Flag className="h-4 w-4" />
          </IconButton>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          {busy ? (
            <span className="hidden items-center gap-1.5 text-[11.5px] text-cream-100/60 md:flex">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {busy}
            </span>
          ) : null}
          <Visualiser engine={engine} className="h-6 w-24" />
          {!wide ? (
            <AppButton tone="outline" size="sm" onClick={() => setSheet(true)}>
              <FolderOpen className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sources</span>
            </AppButton>
          ) : null}
          <AppButton tone="solid" size="sm" disabled={Boolean(busy)} onClick={() => setExportOpen(true)}>
            <Download className="h-3.5 w-3.5" />
            Export
          </AppButton>
        </div>
      </div>

      {wide ? (
        <Group orientation="horizontal" className="min-h-0 flex-1">
          <Panel defaultSize="18%" minSize="12%" maxSize="32%">
            {sourcesPanel}
          </Panel>
          <Separator className="splitter splitter-v" />
          <Panel defaultSize="82%" minSize="50%">
            <Group orientation="vertical">
              <Panel defaultSize="62%" minSize="28%">
                {timeline}
              </Panel>
              <Separator className="splitter splitter-h" />
              <Panel defaultSize="38%" minSize="14%">
                {bottom}
              </Panel>
            </Group>
          </Panel>
        </Group>
      ) : (
        <Group orientation="vertical" className="min-h-0 flex-1">
          <Panel defaultSize="56%" minSize="25%">
            {timeline}
          </Panel>
          <Separator className="splitter splitter-h" />
          <Panel defaultSize="44%" minSize="15%">
            {bottom}
          </Panel>
        </Group>
      )}
      <div aria-live="polite" className="flex h-7 shrink-0 items-center justify-between gap-3 border-t border-line-dark bg-ink-950 px-3 text-[11px] text-cream-100/50">
        <span className="truncate">
          {message ?? (
            <Tip label="Space play/pause · Enter start · S split · Q quantize · M marker · C click · L loop · Ctrl+Z undo · Ctrl+S save · drag clips between tracks">
              <span className="cursor-help underline decoration-dotted underline-offset-2">Shortcuts</span>
            </Tip>
          )}
        </span>
        <span className="tnum hidden font-mono sm:inline">
          {project.tracks.length} tracks · {project.markers.length} markers · {Math.round(zoom)} px/s
        </span>
      </div>

      <Sheet open={sheet} onOpenChange={setSheet} title="Sources">
        {sourcesPanel}
      </Sheet>

      <Modal open={exportOpen} onOpenChange={setExportOpen} title="Export">
        <div className="grid gap-1">
          <Param label="Format">
            <Segmented
              label="Format"
              value={exp.format}
              onValueChange={(v) => setExp((x) => ({ ...x, format: v as ExportOpts["format"] }))}
              options={[
                { value: "wav16", label: "WAV 16" },
                { value: "wav24", label: "WAV 24" },
                { value: "mp3", label: "MP3", title: health ? "Encoded by the worker" : "Needs the worker" },
              ]}
            />
          </Param>
          <Param label="Range">
            <Segmented
              label="Range"
              value={hasLoop ? exp.range : "all"}
              onValueChange={(v) => setExp((x) => ({ ...x, range: v as ExportOpts["range"] }))}
              options={[
                { value: "all", label: "All" },
                { value: "loop", label: "Loop", title: hasLoop ? "Loop region only" : "Set a loop first" },
              ]}
            />
          </Param>
          <Param label="Normalize" value="−1 dB">
            <Toggle label="Peak normalize" checked={exp.normalize} onChange={(v) => setExp((x) => ({ ...x, normalize: v }))} />
          </Param>
        </div>
        {exp.format === "mp3" && !health ? <p className="mt-2 text-[11.5px] text-amber-200/80">Worker offline — MP3 unavailable.</p> : null}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <AppButton tone="solid" onClick={() => void doExport("mix")} disabled={exp.format === "mp3" && !health}>
            Mixdown
          </AppButton>
          <AppButton tone="outline" onClick={() => void doExport("track")} disabled={!selectedTrack || (exp.format === "mp3" && !health)}>
            Selected track
          </AppButton>
          <AppButton tone="outline" onClick={() => void doExport("tracks")} disabled={!project.tracks.length || (exp.format === "mp3" && !health)}>
            All tracks
          </AppButton>
          <AppButton tone="outline" onClick={() => void doExport("midi")} disabled={!project.tracks.some((t) => t.kind === "midi")}>
            MIDI file
          </AppButton>
        </div>
      </Modal>

      <RenameSession open={renaming} name={project.name} onClose={() => setRenaming(false)} onSave={(name) => commit((p) => ({ ...p, name }))} />
    </>
  );
}

function RenameSession({ open, name, onClose, onSave }: { open: boolean; name: string; onClose: () => void; onSave: (name: string) => void }) {
  const [value, setValue] = useState(name);
  useEffect(() => {
    if (open) setValue(name);
  }, [open, name]);
  const save = () => {
    if (value.trim()) onSave(value.trim().slice(0, 80));
    onClose();
  };
  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Rename session"
      footer={
        <>
          <AppButton onClick={onClose}>Cancel</AppButton>
          <AppButton tone="solid" onClick={save}>
            Save
          </AppButton>
        </>
      }
    >
      <input autoFocus value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} aria-label="Session name" className="field field-dark h-9 text-[13px]" />
    </Modal>
  );
}

/* ------------------------------------------------------------- sources */

function SourcesPanel({ onImportJob, onFiles }: { onImportJob: (id: string) => void; onFiles: (f: FileList | null) => void }) {
  const [jobs, setJobs] = useState<{ id: string; name: string; model: string }[]>([]);
  const sources = useStudio((s) => s.sources);
  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem("lyrista:jobs") ?? "{}") as { state?: { history?: { id: string; name: string; model: string }[] } };
      setJobs(raw.state?.history ?? []);
    } catch {
      setJobs([]);
    }
  }, []);
  const list = Object.entries(sources);
  const head = "px-1.5 pb-1 pt-3 font-mono text-[10px] uppercase tracking-[0.12em] text-cream-100/35";
  return (
    <div className="flex h-full flex-col bg-ink-950">
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-line-dark px-3">
        <span className="font-mono text-eyebrow uppercase text-cream-100/50">Sources</span>
        <label className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-[11.5px] text-cream-100/70 hover:bg-white/[0.05]">
          <FileUp className="h-3.5 w-3.5" /> Files
          <input type="file" multiple accept="audio/*,.mid,.midi" className="sr-only" onChange={(e) => onFiles(e.target.files)} />
        </label>
      </div>
      <div className="thin-scroll flex-1 overflow-y-auto p-1.5">
        <p className={head}>Workspace jobs</p>
        {jobs.length ? (
          jobs.slice(0, 20).map((j) => (
            <button key={j.id} type="button" onClick={() => onImportJob(j.id)} className="flex w-full items-center justify-between gap-2 rounded-control px-2 py-1.5 text-left text-[12.5px] hover:bg-white/[0.05]">
              <span className="truncate">{j.name}</span>
              <Plus className="h-3.5 w-3.5 shrink-0 text-cream-100/40" />
            </button>
          ))
        ) : (
          <p className="px-2 py-1 text-[12px] text-cream-100/40">None in this browser.</p>
        )}
        <p className={head}>Loaded audio</p>
        {list.length ? (
          list.map(([k, s]) => (
            <p key={k} className="flex items-center justify-between gap-2 px-2 py-1 text-[12px]">
              <span className="truncate capitalize text-cream-100/75">{s.label}</span>
              <span className={cn("tnum shrink-0 font-mono text-[10.5px]", s.status === "error" ? "text-[#f07272]" : "text-cream-100/40")}>{s.status === "ready" ? `${s.duration?.toFixed(1)}s` : s.status === "error" ? s.error : "…"}</span>
            </p>
          ))
        ) : (
          <p className="px-2 py-1 text-[12px] text-cream-100/40">Nothing loaded.</p>
        )}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- mixer */

const pill = (on: boolean, tone: "amber" | "emerald" | "plain") =>
  cn(
    "h-6 rounded-[5px] border px-1.5 text-[10px] font-semibold",
    on ? (tone === "amber" ? "border-amber-400/60 bg-amber-400/15 text-amber-200" : tone === "emerald" ? "border-emerald-400/60 bg-emerald-400/15 text-emerald-200" : "border-cream-100/60 bg-cream-100/10 text-cream-50") : "border-line-dark-strong text-cream-100/55",
  );

function Mixer({ engine }: { engine: StudioEngine }) {
  const { project, commit, live, checkpoint, selectedTrack, select } = useStudio();
  return (
    <div className="thin-scroll flex h-full overflow-x-auto">
      <div className="flex w-[5.5rem] shrink-0 flex-col items-center gap-2 border-r border-line-dark-strong px-2 py-2" onPointerDown={() => checkpoint()}>
        <span className="w-full font-mono text-[10px] uppercase tracking-[0.1em] text-cream-100/50">Master</span>
        <div className="flex min-h-[60px] flex-1 items-stretch gap-2">
          <Visualiser engine={engine} className="h-14 w-16" />
          <Slider orientation="vertical" label="Master gain" min={-24} max={6} step={0.5} value={project.master.gain} onChange={(v) => live((p) => ({ ...p, master: { ...p.master, gain: v } }))} />
        </div>
        <span className="tnum font-mono text-[10px] text-cream-100/55">{db(project.master.gain)}</span>
        <button type="button" aria-pressed={project.master.limiter} onClick={() => commit((p) => ({ ...p, master: { ...p.master, limiter: !p.master.limiter } }))} className={pill(project.master.limiter, "plain")} title="Limiter at −1 dB">
          LIM
        </button>
      </div>
      {project.tracks.length ? (
        project.tracks.map((t) => (
          <div key={t.id} onPointerDown={() => (select(null, t.id), checkpoint())} className={cn("flex w-[5.5rem] shrink-0 flex-col items-center gap-2 border-r border-line-dark px-2 py-2", selectedTrack === t.id && "bg-white/[0.03]")}>
            <span className="flex w-full items-center gap-1.5 text-[11px]">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: t.color }} />
              <span className="truncate capitalize">{t.name}</span>
            </span>
            <div className="min-h-[60px] flex-1">
              <Slider orientation="vertical" label={`${t.name} gain`} min={-48} max={6} step={0.5} value={t.gain} onChange={(v) => live(ops.updateTrack(t.id, { gain: v }))} />
            </div>
            <span className="tnum font-mono text-[10px] text-cream-100/55">{t.gain > -48 ? db(t.gain) : "−∞"}</span>
            <div className="w-full">
              <Slider label={`${t.name} pan`} min={-1} max={1} step={0.05} value={t.pan} onChange={(v) => live(ops.updateTrack(t.id, { pan: v }))} />
            </div>
            <span className="tnum font-mono text-[10px] text-cream-100/40">{t.pan === 0 ? "C" : t.pan < 0 ? `L${Math.round(-t.pan * 100)}` : `R${Math.round(t.pan * 100)}`}</span>
            <div className="flex gap-1">
              <button type="button" aria-pressed={t.mute} aria-label={`Mute ${t.name}`} onClick={() => commit(ops.updateTrack(t.id, { mute: !t.mute }))} className={pill(t.mute, "amber")}>
                M
              </button>
              <button type="button" aria-pressed={t.solo} aria-label={`Solo ${t.name}`} onClick={() => commit(ops.updateTrack(t.id, { solo: !t.solo }))} className={pill(t.solo, "emerald")}>
                S
              </button>
            </div>
          </div>
        ))
      ) : (
        <p className="p-3 text-[12.5px] text-cream-100/45">No tracks.</p>
      )}
    </div>
  );
}

/* ----------------------------------------------------------- inspector */

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="min-w-0">
      <h3 className="mb-1.5 border-b border-line-dark pb-1.5 font-mono text-eyebrow uppercase text-cream-100/45">{title}</h3>
      <div className="grid gap-0.5">{children}</div>
    </section>
  );
}

function Inspector() {
  const { project, commit, live, checkpoint, selectedTrack, selectedClip } = useStudio();
  const selection = findClip(project, selectedClip);
  const clip = selection?.clip;
  const track = project.tracks.find((t) => t.id === selectedTrack) ?? selection?.track;
  const T = (patch: Partial<Track>) => track && live(ops.updateTrack(track.id, patch));
  const C = (patch: Partial<Clip>) => clip && live(ops.updateClip(clip.id, patch));
  const maxFade = clip ? Math.min(5, clip.duration / 2) : 1;

  return (
    <div className="thin-scroll grid h-full content-start gap-x-8 gap-y-5 overflow-y-auto p-3 md:grid-cols-3" onPointerDown={() => checkpoint()}>
      <Section title={track ? `Track · ${track.name}` : "Track"}>
        {track ? (
          <>
            <Param label="Name">
              <input value={track.name} onChange={(e) => T({ name: e.target.value.slice(0, 40) })} aria-label="Track name" className="field field-dark h-7 px-2 text-[12px]" />
            </Param>
            <Param label="Color">
              <div className="flex flex-wrap gap-1.5">
                {TRACK_PALETTE.map((c) => (
                  <button key={c} type="button" aria-label={`Color ${c}`} aria-pressed={track.color === c} onClick={() => T({ color: c })} className={cn("h-4 w-4 rounded-full", track.color === c && "ring-1 ring-cream-100 ring-offset-2 ring-offset-ink-950")} style={{ background: c }} />
                ))}
              </div>
            </Param>
            {track.kind === "midi" ? (
              <Param label="Wave">
                <Segmented
                  label="Synth waveform"
                  value={track.wave}
                  onValueChange={(v) => commit(ops.updateTrack(track.id, { wave: v as Wave }))}
                  options={[
                    { value: "triangle", label: "Tri" },
                    { value: "sawtooth", label: "Saw" },
                    { value: "square", label: "Sqr" },
                    { value: "sine", label: "Sin" },
                  ]}
                />
              </Param>
            ) : null}
            {(["low", "mid", "high"] as const).map((band) => (
              <Param key={band} label={`EQ ${band}`} value={db(track.eq[band])}>
                <Slider label={`EQ ${band}`} min={-12} max={12} step={0.5} value={track.eq[band]} onChange={(v) => T({ eq: { ...track.eq, [band]: v } })} />
              </Param>
            ))}
            <Param label="Comp" value={track.comp.on ? `${track.comp.threshold} dB` : "off"}>
              <Toggle label="Compressor" checked={track.comp.on} onChange={(v) => T({ comp: { ...track.comp, on: v } })} />
              <div className="ml-2.5 min-w-0 flex-1">
                <Slider label="Compressor threshold" min={-48} max={0} step={1} value={track.comp.threshold} onChange={(v) => T({ comp: { on: true, threshold: v } })} />
              </div>
            </Param>
            <Param label="Reverb" value={`${Math.round(track.reverb * 100)}%`}>
              <Slider label="Reverb send" min={0} max={1} step={0.01} value={track.reverb} onChange={(v) => T({ reverb: v })} />
            </Param>
            <Param label="Delay" value={`${Math.round(track.delay * 100)}%`}>
              <Slider label="Delay send" min={0} max={1} step={0.01} value={track.delay} onChange={(v) => T({ delay: v })} />
            </Param>
          </>
        ) : (
          <p className="py-1 text-[12px] text-cream-100/40">Select a track.</p>
        )}
      </Section>

      <Section title={clip ? `Clip · ${clip.name}` : "Clip"}>
        {clip ? (
          <>
            <Param label="Gain" value={db(clip.gain)}>
              <Slider label="Clip gain" min={-24} max={12} step={0.5} value={clip.gain} onChange={(v) => C({ gain: v })} />
            </Param>
            {clip.kind === "audio" ? (
              <>
                <Param label="Fade in" value={`${clip.fadeIn.toFixed(2)} s`}>
                  <Slider label="Fade in" min={0} max={maxFade} step={0.01} value={Math.min(clip.fadeIn, maxFade)} onChange={(v) => C({ fadeIn: v })} />
                </Param>
                <Param label="Fade out" value={`${clip.fadeOut.toFixed(2)} s`}>
                  <Slider label="Fade out" min={0} max={maxFade} step={0.01} value={Math.min(clip.fadeOut, maxFade)} onChange={(v) => C({ fadeOut: v })} />
                </Param>
                <Param label="Reverse">
                  <Toggle label="Reverse clip" checked={clip.reverse} onChange={(v) => C({ reverse: v })} />
                </Param>
              </>
            ) : (
              <Param label="Notes" value={String(clip.notes?.length ?? 0)}>
                <span className="text-[12px] text-cream-100/50">Piano roll tab</span>
              </Param>
            )}
            <Param label="Start" value={`${clip.start.toFixed(2)} s`}>
              <span />
            </Param>
            <Param label="Length" value={`${clip.duration.toFixed(2)} s`}>
              <span />
            </Param>
          </>
        ) : (
          <p className="py-1 text-[12px] text-cream-100/40">Select a clip.</p>
        )}
      </Section>

      {track ? (
        <Section title="Plugins">
          {PLUGIN_IDS.map((id) => {
            const st = track.plugins[id] ?? { on: false, amount: 0.3 };
            return (
              <Param key={id} label={PLUGIN_LABELS[id]} value={st.on ? `${Math.round(st.amount * 100)}%` : "off"}>
                <Toggle label={`${PLUGIN_LABELS[id]} on`} checked={st.on} onChange={(v) => T({ plugins: { ...track.plugins, [id]: { ...st, on: v } } })} />
                <Knob
                  label={`${PLUGIN_LABELS[id]} amount`}
                  min={0}
                  max={1}
                  value={st.amount}
                  onChange={(v) => T({ plugins: { ...track.plugins, [id]: { ...st, amount: v } } })}
                  format={(v) => `${Math.round(v * 100)}%`}
                />
              </Param>
            );
          })}
        </Section>
      ) : null}

      <Section title="Session FX">
        <Param label="Rev time" value={`${project.fx.decay.toFixed(1)} s`}>
          <Slider label="Reverb decay" min={0.5} max={8} step={0.1} value={project.fx.decay} onChange={(v) => live((p) => ({ ...p, fx: { ...p.fx, decay: v } }))} />
        </Param>
        <Param label="Dly fbk" value={`${Math.round(project.fx.feedback * 100)}%`}>
          <Slider label="Delay feedback" min={0} max={0.8} step={0.01} value={project.fx.feedback} onChange={(v) => live((p) => ({ ...p, fx: { ...p.fx, feedback: v } }))} />
        </Param>
        <Param label="Dly time" value="1/8 dot">
          <span className="tnum font-mono text-[11px] text-cream-100/50">{((60 / project.bpm) * 0.75).toFixed(3)} s</span>
        </Param>
        <Param label="Master" value={db(project.master.gain)}>
          <Slider label="Master gain" min={-24} max={6} step={0.5} value={project.master.gain} onChange={(v) => live((p) => ({ ...p, master: { ...p.master, gain: v } }))} />
        </Param>
        <Param label="Limiter" value="−1 dB">
          <Toggle label="Master limiter" checked={project.master.limiter} onChange={(v) => live((p) => ({ ...p, master: { ...p.master, limiter: v } }))} />
        </Param>
        <Param label="Click">
          <Toggle label="Metronome" checked={project.metronome} onChange={(v) => live((p) => ({ ...p, metronome: v }))} />
        </Param>
      </Section>
    </div>
  );
}

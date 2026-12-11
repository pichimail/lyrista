"use client";

import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  FilePlus2,
  FileUp,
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
  Scissors,
  SkipBack,
  Timer,
  Trash2,
  Undo2,
  Wand2,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Group, Panel, Separator } from "react-resizable-panels";
import { Midi } from "@tonejs/midi";
import { colorFor, downloadBlob, encodeWav, fetchMidi, parseMidi, TRACK_PALETTE } from "@/lib/audio";
import { cn, formatClock } from "@/lib/shared";
import { saveMedia, readMedia } from "@/lib/studio-media";
import { listCloudProjects, saveCloudSnapshot } from "@/lib/studio-cloud-client";
import { convertToMp3, DEMO_ID, getJob, midiFileUrl, stemUrl } from "@/lib/worker-client";
import { AppTopBar, useWorkerHealth } from "../app/top-bar";
import { AppButton, IconButton, Menu, Modal, Select, Sheet, Slider, Tabs, TabsContent, TabsList, TabsTrigger } from "../kit";
import { StudioEngine } from "./engine";
import { MidiEditor } from "./midi-editor";
import { Timeline } from "./timeline";
import { Visualizer } from "./visualizer";
import { clipDefaults, DEFAULT_FX, emptyProject, normalizeProject, ops, projectEnd, uid, useStudio, type Clip, type Fx, type Project, type Snap, type Track } from "./store";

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

/** Only edits that need a reschedule count as structural; gain, FX and mixer changes are applied live. */
const structure = (p: Project) => JSON.stringify([p.bpm, p.loop, p.tracks.map((t) => [t.id, t.clips.map((c) => [c.id, c.start, c.offset, c.duration, c.rate, c.transpose, c.notes?.length ?? 0])])]);

function LevelMeter({ read }: { read: () => number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      if (ref.current) ref.current.style.transform = `scaleY(${read()})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [read]);
  return (
    <div aria-hidden className="relative h-full w-1 overflow-hidden bg-white/[0.06]">
      <div ref={ref} className="h-full w-full origin-bottom bg-cream-100/70" style={{ transform: "scaleY(0)" }} />
    </div>
  );
}

export function StudioApp() {
  const health = useWorkerHealth(20000);
  const params = useSearchParams();
  const engine = useMemo(() => new StudioEngine(), []);
  const { project, commit, undo, redo, zoom, setZoom, master, setMaster, metronome, setMetronome, mp3Bitrate, selectedClip, selectedTrack, sources, setSource, message, say, select } = useStudio();
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState("");
  const [, setLoadedTick] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const posRef = useRef<HTMLSpanElement>(null);
  const projectFile = useRef<HTMLInputElement>(null);
  const wide = useMedia("(min-width: 900px)");
  const headerWidth = wide ? 168 : 104;
  const imported = useRef(new Set<string>());
  const [hydrated,setHydrated]=useState(false);
  const cloudRevision = useRef<{id:string;revision:number}|null>(null);

  /* ---------- sources ---------- */
  const loadSource = useCallback(
    async (key: string, url: string, label: string) => {
      if (engine.buffers.has(key)) return;
      setSource(key, { url, label, status: "loading" });
      try {
        const media = key.startsWith("local:") ? await readMedia(key) : await fetch(url).then(r => { if(!r.ok) throw Error("Audio source unavailable"); return r.blob(); });
        if (!media) throw Error("Local audio missing. Reimport the source file.");
        const duration = await engine.load(key, await media.arrayBuffer());
        setSource(key, { url, label, status: "ready", duration });
        setLoadedTick((n) => n + 1);
      } catch (e) {
        setSource(key, { url, label, status: "error", error: e instanceof Error ? e.message : "Load failed" });
      }
    },
    [engine, setSource],
  );

  useEffect(() => {
    void Promise.resolve(useStudio.persist.rehydrate()).then(() => { engine.setMaster(useStudio.getState().master);setHydrated(true); });
    return () => engine.dispose();
  }, [engine]);

  useEffect(() => {
    for (const t of project.tracks)
      for (const c of t.clips)
        if (c.kind === "audio" && c.source && !sources[c.source]) void loadSource(c.source, c.source, c.name);
  }, [project.tracks, sources, loadSource]);

  const importJob = useCallback(
    async (id: string) => {
      if (imported.current.has(id)) return;
      imported.current.add(id);
      setBusy("Importing job");
      try {
        const job = await getJob(id);
        if (job.status !== "done" || !job.result) throw new Error(`Job is ${job.status}`);
        const r = job.result;
        const tracks: Track[] = r.stems.map((stem, i) => {
          const url = stemUrl(id, stem, "mp3");
          void loadSource(url, url, stem);
          return { id: uid(), name: stem, kind: "audio", color: colorFor(stem, i), gain: 0, pan: 0, mute: false, solo: false, fx: { ...DEFAULT_FX }, clips: [clipDefaults({ id: uid(), kind: "audio", name: stem, start: 0, duration: r.duration, source: url })] };
        });
        for (const stem of Object.keys(job.midi ?? {})) {
          const midi = await fetchMidi(midiFileUrl(id, stem));
          tracks.push({ id: uid(), name: `${stem} midi`, kind: "midi", color: colorFor("midi"), gain: 0, pan: 0, mute: true, solo: false, fx: { ...DEFAULT_FX }, clips: [clipDefaults({ id: uid(), kind: "midi", name: `${stem}.mid`, start: 0, duration: Math.max(r.duration, midi.duration), notes: midi.notes })] });
        }
        commit((p) => ({ ...p, name: job.name, bpm: p.tracks.length ? p.bpm : Math.round(r.bpm ?? p.bpm), tracks: [...p.tracks, ...tracks] }));
        say(`Imported ${r.stems.length} stems${Object.keys(job.midi ?? {}).length ? " + MIDI (muted)" : ""} from “${job.name}”.`);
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
    if (id && (id === DEMO_ID || /^[a-f0-9]{12}$/.test(id))) void importJob(id);
  }, [params, importJob]);

  useEffect(()=>{
    if(!hydrated||params.get("browserStems")!=="1")return;
    try{
      const raw=sessionStorage.getItem("lyrista:browser-stems");if(!raw)return;
      const payload=JSON.parse(raw) as {name:string;tracks:{id:string;name:string;duration:number}[]};
      if(!Array.isArray(payload.tracks)||payload.tracks.length!==4||payload.tracks.some(t=>typeof t.id!=="string"||!t.id.startsWith("local:")||!Number.isFinite(t.duration)||t.duration<=0))throw Error("Invalid browser stem session");
      sessionStorage.removeItem("lyrista:browser-stems");
      const tracks:Track[]=payload.tracks.map((t,i)=>({id:uid(),name:t.name,kind:"audio",color:colorFor(t.name,i),gain:0,pan:0,mute:false,solo:false,fx:{...DEFAULT_FX},clips:[clipDefaults({id:uid(),kind:"audio",name:t.name,start:0,duration:t.duration,source:t.id})]}));
      commit(p=>({...p,name:payload.name,tracks:[...p.tracks,...tracks]}));say("Imported four local AI stems.");
    }catch{say("Could not import local stems.");}
  },[params,commit,say,hydrated]);

  const importFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    for (const file of Array.from(files)) {
      try {
        if (/\.midi?$/i.test(file.name)) {
          const midi = parseMidi(await file.arrayBuffer());
          commit(ops.addTrack({ id: uid(), name: file.name.replace(/\.midi?$/i, ""), kind: "midi", color: colorFor("midi"), gain: 0, pan: 0, mute: false, solo: false, fx: { ...DEFAULT_FX }, clips: [clipDefaults({ id: uid(), kind: "midi", name: file.name, start: 0, duration: Math.max(1, midi.duration), notes: midi.notes })] }));
        } else {
          const key = "local:" + crypto.randomUUID();
          setSource(key, { url: "", label: file.name, status: "loading" });
          const duration = await engine.load(key, await file.arrayBuffer());
          await saveMedia(key, file);
          setSource(key, { url: "", label: file.name, status: "ready", duration });
          const color = TRACK_PALETTE[useStudio.getState().project.tracks.length % TRACK_PALETTE.length];
          commit(ops.addTrack({ id: uid(), name: file.name.replace(/\.[^.]+$/, ""), kind: "audio", color, gain: 0, pan: 0, mute: false, solo: false, fx: { ...DEFAULT_FX }, clips: [clipDefaults({ id: uid(), kind: "audio", name: file.name, start: 0, duration, source: key })] }));
        }
      } catch {
        say(`Couldn't decode ${file.name}.`);
      }
    }
  };

  const importProject = async (file: File | undefined) => {
    if (!file) return;
    try {
      const next = normalizeProject(JSON.parse(await file.text()));
      if (!next.tracks.length) throw new Error("no tracks");
      cloudRevision.current=null;
      commit(() => next);
      say(`Opened “${next.name}”.`);
    } catch {
      say("That file isn't a Lyrista project.");
    }
  };

  const exportProject = () => {
    downloadBlob(new Blob([JSON.stringify(project, null, 2)], { type: "application/json" }), `${project.name.replace(/[\\/:*?"<>|]/g, "")}.lyrista.json`);
    say("Project exported.");
  };

  const saveCloud = async () => {
    if(busy)return;
    setBusy("Saving cloud project");
    try {
      const result=await saveCloudSnapshot(useStudio.getState().project,cloudRevision.current,setBusy);
      cloudRevision.current={id:result.id,revision:result.revision};
      // Do not replace edits made during the upload; keep the local project authoritative.
      say("Cloud snapshot saved.");
    }catch(e){say(e instanceof Error?e.message:"Cloud save failed.");}
    finally{setBusy(null);}
  };
  const openCloud = async () => {
    if(busy)return;
    setBusy("Opening cloud project");
    try {
      const {projects}=await listCloudProjects();
      if(!projects.length){say("No cloud projects yet.");return;}
      const latest=projects[0];
      if(!window.confirm("Open the latest cloud project: "+latest.name+"? Export your current project first if needed."))return;
      cloudRevision.current={id:latest.id,revision:latest.revision};
      commit(()=>normalizeProject(latest.document));say("Opened cloud project.");
    }catch(e){say(e instanceof Error?e.message:"Cloud load failed.");}
    finally{setBusy(null);}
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

  useEffect(() => {
    engine.setMaster(master);
  }, [engine, master]);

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
      if (posRef.current) posRef.current.textContent = formatClock(t);
      const end = projectEnd(useStudio.getState().project);
      if (engine.playing && !useStudio.getState().project.loop.on && end && t > end + 0.3) {
        engine.pause();
        engine.seek(0);
        setPlaying(false);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engine]);

  /* ---------- export ---------- */
  const doExport = async (format: "wav" | "mp3", trackId?: string, bitrate = mp3Bitrate) => {
    const p = useStudio.getState().project;
    const end = projectEnd(p);
    if (!end) return say("Nothing to export yet.");
    setBusy(format === "mp3" ? "Rendering + encoding MP3" : "Rendering");
    try {
      const buf = await engine.render(p, end + 0.5, trackId);
      const wav = encodeWav(buf);
      const base = `${p.name}${trackId ? ` - ${p.tracks.find((t) => t.id === trackId)?.name}` : ""}`.replace(/[\\/:*?"<>|]/g, "");
      if (format === "wav") downloadBlob(wav, `${base}.wav`);
      else downloadBlob(await convertToMp3(wav, `${base}.wav`, bitrate), `${base}.mp3`);
      say(`Exported ${base}.${format}${format === "mp3" ? ` · ${bitrate} kbps` : ""}`);
    } catch (e) {
      say(format === "mp3" ? `MP3 needs the worker (${e instanceof Error ? e.message : "failed"}). WAV still works.` : `Render failed: ${e instanceof Error ? e.message : ""}`);
    }
    setBusy(null);
  };

  const exportMidi = () => {
    const p=useStudio.getState().project;
    const midi=new Midi(); midi.header.setTempo(p.bpm);
    for(const t of p.tracks){
      if(t.kind!=="midi")continue;
      const track=midi.addTrack();track.name=t.name;
      for(const c of t.clips){if(c.kind!=="midi")continue;for(const n of c.notes??[]){const start=Math.max(0,n.start);const end=Math.min(c.duration,n.end);const pitch=n.pitch+c.transpose;if(end>start&&pitch>=0&&pitch<=127)track.addNote({midi:pitch,time:c.start+start,duration:end-start,velocity:Math.max(0.01,Math.min(1,n.velocity))});}}
    }
    if(!midi.tracks.some(t=>t.notes.length))return say("No MIDI notes to export.");
    downloadBlob(new Blob([new Uint8Array(midi.toArray())],{type:"audio/midi"}),`${p.name.replace(/[^a-zA-Z0-9 _.-]/g,"")||"session"}.mid`);say("MIDI exported.");
  };

  /* ---------- keyboard ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [role='menu'], [role='dialog'], [role='listbox'], [role='application']")) return;
      const mod = e.metaKey || e.ctrlKey;
      const s = useStudio.getState();
      const clip = s.selectedClip;
      if (e.key === " ") {
        e.preventDefault();
        void playPause();
      } else if (e.key === "Enter") engine.seek(0);
      else if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) s.redo();
        else s.undo();
      } else if (mod && e.key.toLowerCase() === "d" && clip) {
        e.preventDefault();
        s.commit(ops.duplicateClip(clip));
      } else if ((e.key === "Delete" || e.key === "Backspace") && clip) {
        s.commit(ops.deleteClip(clip));
        s.select(null);
      } else if (e.key.toLowerCase() === "s" && clip && !mod) s.commit(ops.splitClip(clip, engine.position));
      else if (e.key.toLowerCase() === "q" && clip) s.commit(ops.quantizeClip(clip));
      else if (e.key.toLowerCase() === "l" && !mod) s.commit((p) => ({ ...p, loop: { ...p.loop, on: !p.loop.on } }));
      else if (e.key.toLowerCase() === "m" && !mod) s.setMetronome(!s.metronome);
      else if (e.key === "+" || e.key === "=") s.setZoom(s.zoom * 1.25);
      else if (e.key === "-") s.setZoom(s.zoom / 1.25);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [engine, playPause]);

  const selectedTrackObj = project.tracks.find((t) => t.id === selectedTrack);
  const selectedClipObj = project.tracks.flatMap((t) => t.clips).find((c) => c.id === selectedClip);

  const fit = () => {
    const el = scrollRef.current;
    const end = projectEnd(project);
    if (el && end) setZoom((el.clientWidth - headerWidth - 24) / end);
  };

  const bitrates = [320, 256, 192, 128].map((b) => ({ label: `${b} kbps`, onSelect: () => void doExport("mp3", undefined, b) }));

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
            <p className="mt-1 text-[12px] text-cream-100/45">Open a Workspace job, or drop audio / .mid files.</p>
            <div className="mt-4 flex justify-center gap-2">
              <Link href="/workspace" className="inline-flex h-8 items-center rounded-control border border-line-dark-strong px-3 text-[12.5px] hover:bg-white/[0.05]">
                Workspace
              </Link>
              <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-control bg-cream-100 px-3 text-[12.5px] font-medium text-ink-900">
                <FileUp className="h-3.5 w-3.5" /> Import files
                <input type="file" multiple accept="audio/*,.mid,.midi" className="sr-only" onChange={(e) => void importFiles(e.target.files)} />
              </label>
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
        <TabsTrigger value="fx">FX</TabsTrigger>
        <TabsTrigger value="clip">Clip</TabsTrigger>
        <TabsTrigger value="roll">Piano roll</TabsTrigger>
        <TabsTrigger value="visual">Visual</TabsTrigger>
      </TabsList>
      <TabsContent value="mixer" className="min-h-0 flex-1 outline-none">
        <Mixer engine={engine} onExportTrack={(id, f) => void doExport(f, id)} />
      </TabsContent>
      <TabsContent value="fx" className="min-h-0 flex-1 outline-none">
        <FxRack />
      </TabsContent>
      <TabsContent value="clip" className="min-h-0 flex-1 outline-none">
        <ClipPanel engine={engine} />
      </TabsContent>
      <TabsContent value="roll" className="min-h-0 flex-1 p-2 outline-none">
        {selectedClipObj?.kind === "midi" ? (
          <MidiEditor key={selectedClipObj.id} clip={selectedClipObj} color={selectedTrackObj?.color ?? colorFor("midi")} bpm={project.bpm} />
        ) : (
          <p className="p-2 text-[12.5px] text-cream-100/45">Select a MIDI clip.</p>
        )}
      </TabsContent>
      <TabsContent value="visual" className="min-h-0 flex-1 outline-none">
        <Visualizer engine={engine} />
      </TabsContent>
    </Tabs>
  );

  return (
    <>
      <AppTopBar
        active="studio"
        health={health}
        center={
          <>
            <Menu
              align="start"
              items={[
                { label: "Rename", icon: <Pencil className="h-3.5 w-3.5" />, onSelect: () => (setNewName(project.name), setRenaming(true)) },
                { label: "Load bundled demo", onSelect: () => { imported.current.delete(DEMO_ID); void importJob(DEMO_ID); } },
                { label: "New project", icon: <FilePlus2 className="h-3.5 w-3.5" />, onSelect: () => (cloudRevision.current=null, commit(() => emptyProject()), say("New project.")) },
                { label: "Save cloud snapshot", onSelect: () => void saveCloud() },
                { label: "Open latest cloud snapshot", onSelect: () => void openCloud() },
                { label: "Export project", icon: <Download className="h-3.5 w-3.5" />, onSelect: exportProject },
                { label: "Import project", icon: <FileUp className="h-3.5 w-3.5" />, onSelect: () => projectFile.current?.click() },
              ]}
              trigger={
                <button type="button" aria-label="Project menu" className="flex h-8 max-w-[14rem] items-center gap-1.5 rounded-control px-2 text-[12.5px] text-cream-100/70 hover:bg-white/[0.05]">
                  <span className="truncate">{project.name}</span>
                </button>
              }
            />
            <input ref={projectFile} type="file" accept=".json,application/json" className="sr-only" onChange={(e) => void importProject(e.target.files?.[0])} />
          </>
        }
      />
      {/* transport */}
      <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-line-dark bg-ink-950 px-2 py-1.5 sm:gap-1.5 sm:px-3">
        <IconButton label={playing ? "Pause (Space)" : "Play (Space)"} onClick={() => void playPause()} className="bg-cream-100 text-ink-900 hover:bg-cream-50 hover:text-ink-900">
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-px" />}
        </IconButton>
        <IconButton label="Return to start (Enter)" onClick={() => engine.seek(0)}>
          <SkipBack className="h-4 w-4" />
        </IconButton>
        <IconButton label="Loop (L) — Shift+drag the ruler to set" active={project.loop.on} onClick={() => commit((p) => ({ ...p, loop: { ...p.loop, on: !p.loop.on } }))}>
          <Repeat className="h-4 w-4" />
        </IconButton>
        <IconButton label="Metronome (M)" active={metronome} onClick={() => setMetronome(!metronome)}>
          <Timer className="h-4 w-4" />
        </IconButton>
        <span ref={posRef} className="tnum w-[4.6rem] text-center font-mono text-[12px] text-cream-100/80">
          00:00.0
        </span>
        <label className="flex h-8 items-center gap-1 rounded-control border border-line-dark-strong px-2">
          <span className="sr-only">Tempo</span>
          <input
            type="number"
            min={30}
            max={300}
            value={project.bpm}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (v >= 30 && v <= 300) commit((p) => ({ ...p, bpm: v }));
            }}
            className="tnum w-11 bg-transparent font-mono text-[12px] outline-none"
            aria-label="Tempo in BPM"
          />
          <span className="font-mono text-[10px] text-cream-100/40">BPM</span>
        </label>
        <Select
          label="Snap"
          value={project.snap}
          onValueChange={(v) => commit((p) => ({ ...p, snap: v as Snap }))}
          className="w-[5.5rem]"
          options={[
            { value: "off", label: "Snap off" },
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
          <IconButton label="Zoom to fit" onClick={fit}>
            <Maximize2 className="h-4 w-4" />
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
          <IconButton label="Split at playhead (S)" disabled={!selectedClip} onClick={() => selectedClip && commit(ops.splitClip(selectedClip, engine.position))}>
            <Scissors className="h-4 w-4" />
          </IconButton>
          <IconButton label="Quantize MIDI (Q)" disabled={selectedClipObj?.kind !== "midi"} onClick={() => selectedClip && commit(ops.quantizeClip(selectedClip))}>
            <Wand2 className="h-4 w-4" />
          </IconButton>
          <IconButton label="Duplicate (Ctrl+D)" disabled={!selectedClip} onClick={() => selectedClip && commit(ops.duplicateClip(selectedClip))}>
            <Copy className="h-4 w-4" />
          </IconButton>
          <IconButton label="Delete clip" disabled={!selectedClip} onClick={() => selectedClip && (commit(ops.deleteClip(selectedClip)), select(null))}>
            <Trash2 className="h-4 w-4" />
          </IconButton>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {busy ? (
            <span className="hidden items-center gap-1.5 text-[11.5px] text-cream-100/60 md:flex">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {busy}
            </span>
          ) : null}
          <div className="hidden items-center gap-2 lg:flex">
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-cream-100/40">Master</span>
            <Slider label="Master gain" value={master} min={0} max={1.5} step={0.01} onChange={setMaster} className="w-20" />
            <div className="h-4 w-1">
              <LevelMeter read={useCallback(() => engine.masterLevel01(), [engine])} />
            </div>
          </div>
          {!wide ? (
            <AppButton tone="outline" size="sm" onClick={() => setSheet(true)}>
              <FolderOpen className="h-3.5 w-3.5" />
              Sources
            </AppButton>
          ) : null}
          <Menu
            items={[
              { label: "Mixdown · WAV", onSelect: () => void doExport("wav") },
              { label: health ? "Mixdown · MP3" : "Mixdown · MP3 (worker offline)", disabled: !health, children: bitrates },
              "separator",
              { label: "Selected track · WAV", disabled: !selectedTrack, onSelect: () => selectedTrack && void doExport("wav", selectedTrack) },
              { label: "Selected track · MP3", disabled: !selectedTrack || !health, children: bitrates.map((b) => ({ ...b, onSelect: () => selectedTrack && void doExport("mp3", selectedTrack, Number(b.label)) })) },
              "separator",
              { label: "MIDI · .mid", onSelect: exportMidi },
              { label: "Project file · .json", onSelect: exportProject },
            ]}
            trigger={
              <AppButton tone="solid" size="sm" disabled={Boolean(busy)}>
                <Download className="h-3.5 w-3.5" />
                Export
              </AppButton>
            }
          />
        </div>
      </div>

      {wide ? (
        <Group orientation="horizontal" className="min-h-0 flex-1">
          <Panel defaultSize="19%" minSize="13%" maxSize="32%">
            {sourcesPanel}
          </Panel>
          <Separator className="splitter splitter-v" />
          <Panel defaultSize="81%" minSize="50%">
            <Group orientation="vertical">
              <Panel defaultSize="66%" minSize="30%">
                {timeline}
              </Panel>
              <Separator className="splitter splitter-h" />
              <Panel defaultSize="34%" minSize="14%">
                {bottom}
              </Panel>
            </Group>
          </Panel>
        </Group>
      ) : (
        <Group orientation="vertical" className="min-h-0 flex-1">
          <Panel defaultSize="62%" minSize="25%">
            {timeline}
          </Panel>
          <Separator className="splitter splitter-h" />
          <Panel defaultSize="38%" minSize="15%">
            {bottom}
          </Panel>
        </Group>
      )}
      <div aria-live="polite" className="flex h-7 shrink-0 items-center justify-between gap-3 border-t border-line-dark bg-ink-950 px-3 text-[11px] text-cream-100/50">
        <span className="truncate">{message ?? "Space play · S split · Q quantize · L loop · M metronome · Ctrl+Z undo"}</span>
        <span className="tnum hidden font-mono sm:inline">
          {project.tracks.length} tracks · {Math.round(zoom)} px/s
        </span>
      </div>
      <Modal
        open={renaming}
        onOpenChange={setRenaming}
        title="Rename project"
        footer={
          <>
            <AppButton onClick={() => setRenaming(false)}>Cancel</AppButton>
            <AppButton
              tone="solid"
              onClick={() => {
                if (newName.trim()) commit((p) => ({ ...p, name: newName.trim().slice(0, 80) }));
                setRenaming(false);
              }}
            >
              Save
            </AppButton>
          </>
        }
      >
        <input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} aria-label="Project name" className="field field-dark h-9 text-[13px]" />
      </Modal>
      <Sheet open={sheet} onOpenChange={setSheet} title="Sources">
        {sourcesPanel}
      </Sheet>
    </>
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
        <p className="px-1.5 pb-1 pt-2 font-mono text-[10px] uppercase tracking-[0.12em] text-cream-100/35">Workspace jobs</p>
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
        <p className="px-1.5 pb-1 pt-4 font-mono text-[10px] uppercase tracking-[0.12em] text-cream-100/35">Loaded audio</p>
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

function Mixer({ engine, onExportTrack }: { engine: StudioEngine; onExportTrack: (id: string, f: "wav" | "mp3") => void }) {
  const { project, commit, live, checkpoint, selectedTrack, select } = useStudio();
  const read = useCallback((id: string) => () => engine.level01(id), [engine]);
  if (!project.tracks.length) return <p className="p-3 text-[12.5px] text-cream-100/45">No tracks.</p>;
  return (
    <div className="thin-scroll flex h-full gap-px overflow-x-auto">
      {project.tracks.map((t) => (
        <div key={t.id} onPointerDown={() => select(null, t.id)} className={cn("flex w-[5.5rem] shrink-0 flex-col items-center gap-2 border-r border-line-dark px-2 py-2", selectedTrack === t.id && "bg-white/[0.03]")}>
          <span className="flex w-full items-center gap-1.5 text-[11px]">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: t.color }} />
            <span className="truncate capitalize">{t.name}</span>
          </span>
          <div className="flex min-h-[60px] flex-1 gap-1.5" onPointerDown={() => checkpoint()}>
            <Slider orientation="vertical" label={`${t.name} gain`} min={-48} max={6} step={0.5} value={t.gain} onChange={(v) => live(ops.updateTrack(t.id, { gain: v }))} />
            <LevelMeter read={read(t.id)} />
          </div>
          <span className="tnum font-mono text-[10px] text-cream-100/55">{t.gain > -48 ? `${t.gain > 0 ? "+" : ""}${t.gain.toFixed(1)} dB` : "−∞"}</span>
          <div className="w-full" onPointerDown={() => checkpoint()}>
            <Slider label={`${t.name} pan`} min={-1} max={1} step={0.05} value={t.pan} onChange={(v) => live(ops.updateTrack(t.id, { pan: v }))} />
          </div>
          <span className="tnum font-mono text-[10px] text-cream-100/40">{t.pan === 0 ? "C" : t.pan < 0 ? `L${Math.round(-t.pan * 100)}` : `R${Math.round(t.pan * 100)}`}</span>
          <div className="flex gap-1">
            <button type="button" aria-pressed={t.mute} aria-label={`Mute ${t.name}`} onClick={() => commit(ops.updateTrack(t.id, { mute: !t.mute }))} className={cn("h-6 w-6 rounded-[5px] border text-[10px] font-semibold", t.mute ? "border-amber-400/60 bg-amber-400/15 text-amber-200" : "border-line-dark-strong text-cream-100/55")}>
              M
            </button>
            <button type="button" aria-pressed={t.solo} aria-label={`Solo ${t.name}`} onClick={() => commit(ops.updateTrack(t.id, { solo: !t.solo }))} className={cn("h-6 w-6 rounded-[5px] border text-[10px] font-semibold", t.solo ? "border-emerald-400/60 bg-emerald-400/15 text-emerald-200" : "border-line-dark-strong text-cream-100/55")}>
              S
            </button>
          </div>
          <Menu
            align="start"
            items={[
              { label: "Export WAV", onSelect: () => onExportTrack(t.id, "wav") },
              { label: "Export MP3", onSelect: () => onExportTrack(t.id, "mp3") },
              "separator",
              { label: "Duplicate track", icon: <Copy className="h-3.5 w-3.5" />, onSelect: () => commit(ops.duplicateTrack(t.id)) },
              { label: "Move up", icon: <ArrowUp className="h-3.5 w-3.5" />, onSelect: () => commit(ops.moveTrack(t.id, -1)) },
              { label: "Move down", icon: <ArrowDown className="h-3.5 w-3.5" />, onSelect: () => commit(ops.moveTrack(t.id, 1)) },
              "separator",
              { label: "Remove track", danger: true, onSelect: () => commit(ops.removeTrack(t.id)) },
            ]}
            trigger={
              <button type="button" className="h-6 rounded-md px-1.5 text-[10.5px] text-cream-100/50 hover:bg-white/[0.06] hover:text-cream-50" aria-label={`${t.name} track menu`}>
                Track…
              </button>
            }
          />
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------ fx rack */

const FX_COLS: [keyof Fx, string, number, number, number][] = [
  ["lpf", "Low-pass", 20, 20000, 10],
  ["hpf", "High-pass", 20, 20000, 10],
  ["reverb", "Reverb", 0, 1, 0.01],
  ["delay", "Delay", 0, 1, 0.01],
  ["chorus", "Chorus", 0, 1, 0.01],
  ["phaser", "Phaser", 0, 1, 0.01],
  ["drive", "Drive", 0, 1, 0.01],
  ["comp", "Compress", 0, 1, 0.01],
];
const fxValue = (k: keyof Fx, v: number) => (k === "reverb" || k === "delay" ? `${Math.round(v * 100)}%` : v >= 1000 ? `${(v / 1000).toFixed(1)} kHz` : `${Math.round(v)} Hz`);

function FxRack() {
  const { project, live, checkpoint } = useStudio();
  if (!project.tracks.length) return <p className="p-3 text-[12.5px] text-cream-100/45">No tracks.</p>;
  return (
    <div className="thin-scroll h-full overflow-auto">
      <table className="w-full min-w-[560px] border-collapse text-[12px]">
        <thead>
          <tr className="border-b border-line-dark text-left font-mono text-[10px] uppercase tracking-[0.12em] text-cream-100/40">
            <th className="px-3 py-2 font-normal">Track</th>
            {FX_COLS.map(([k, label]) => (
              <th key={k} className="px-3 py-2 font-normal">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {project.tracks.map((t) => (
            <tr key={t.id} className="border-b border-line-dark">
              <th scope="row" className="px-3 py-1.5 font-normal">
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: t.color }} />
                  <span className="capitalize">{t.name}</span>
                </span>
              </th>
              {FX_COLS.map(([k, label, min, max, step]) => (
                <td key={k} className="px-3 py-1.5">
                  <div className="flex items-center gap-2" onPointerDown={() => checkpoint()}>
                    <Slider label={`${t.name} ${label}`} min={min} max={max} step={step} value={t.fx[k]} onChange={(v) => live(ops.setFx(t.id, { [k]: v }))} />
                    <span className="tnum w-14 shrink-0 text-right font-mono text-[10.5px] text-cream-100/45">{fxValue(k, t.fx[k])}</span>
                  </div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------------------------------------------------------- clip panel */

const clipValue = (k: keyof Clip, v: number) => (k === "gain" ? `${Math.round(v * 100)}%` : k === "rate" ? `${v.toFixed(2)}×` : k === "transpose" ? `${v > 0 ? "+" : ""}${v} st` : `${v.toFixed(2)} s`);

function ClipPanel({ engine }: { engine: StudioEngine }) {
  const { project, selectedClip, commit, live, checkpoint, select } = useStudio();
  const track = project.tracks.find((t) => t.clips.some((c) => c.id === selectedClip));
  const clip = track?.clips.find((c) => c.id === selectedClip);
  if (!clip || !track) return <p className="p-3 text-[12.5px] text-cream-100/45">Select a clip.</p>;
  const rows: [string, "gain" | "fadeIn" | "fadeOut" | "rate" | "transpose", number, number, number][] = [
    ["Gain", "gain", 0, 2, 0.01],
    ["Fade in", "fadeIn", 0, 5, 0.01],
    ["Fade out", "fadeOut", 0, 5, 0.01],
    clip.kind === "audio" ? ["Rate", "rate", 0.5, 2, 0.01] : ["Transpose", "transpose", -24, 24, 1],
  ];
  return (
    <div className="thin-scroll grid h-full content-start gap-x-6 gap-y-3 overflow-y-auto p-3 sm:grid-cols-2">
      <div className="flex items-baseline justify-between gap-3 sm:col-span-2">
        <p className="truncate text-[13px]">
          {clip.name} <span className="text-cream-100/45">· {track.name}</span>
        </p>
        <p className="tnum shrink-0 font-mono text-[11px] text-cream-100/45">
          {clip.start.toFixed(2)} s · {clip.duration.toFixed(2)} s
        </p>
      </div>
      {rows.map(([label, key, min, max, step]) => (
        <div key={key} className="grid gap-1 text-[11.5px] text-cream-100/60">
          <span className="flex justify-between">
            <span>{label}</span>
            <span className="tnum font-mono text-cream-100/80">{clipValue(key, clip[key])}</span>
          </span>
          <div onPointerDown={() => checkpoint()}>
            <Slider label={`${clip.name} ${label}`} min={min} max={max} step={step} value={clip[key]} onChange={(v) => live(ops.setClip(clip.id, { [key]: v }))} />
          </div>
        </div>
      ))}
      <div className="flex flex-wrap gap-1.5 sm:col-span-2">
        <AppButton size="sm" onClick={() => commit(ops.quantizeClip(clip.id))} disabled={clip.kind !== "midi"}>
          <Wand2 className="h-3.5 w-3.5" /> Quantize
        </AppButton>
        <AppButton size="sm" onClick={() => commit(ops.splitClip(clip.id, engine.position))}>
          <Scissors className="h-3.5 w-3.5" /> Split
        </AppButton>
        <AppButton size="sm" onClick={() => commit(ops.duplicateClip(clip.id))}>
          <Copy className="h-3.5 w-3.5" /> Duplicate
        </AppButton>
        <AppButton
          size="sm"
          tone="danger"
          onClick={() => {
            commit(ops.deleteClip(clip.id));
            select(null);
          }}
        >
          <Trash2 className="h-3.5 w-3.5" /> Delete
        </AppButton>
      </div>
    </div>
  );
}

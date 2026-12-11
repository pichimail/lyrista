"use client";

/* Live, playable Workspace + Studio dashboards for the landing page, driven by bundled original demo audio and authored MIDI in /demo. */
import { Pause, Play } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { colorFor, fetchMidi, type MidiNote } from "@/lib/audio";
import { cn } from "@/lib/shared";
import { StemPlayer } from "./audio/stem-player";

const STEMS = ["vocals", "drums", "bass", "other"] as const;

function useDemoPeaks() {
  const [peaks, setPeaks] = useState<Record<string, number[]>>({});
  useEffect(() => {
    let alive = true;
    void Promise.all(
      [...STEMS, "mix"].map(async (s) => {
        const r = await fetch(`/demo/${s}.peaks.json`);
        return [s, ((await r.json()) as { peaks: number[] }).peaks] as const;
      }),
    ).then((e) => alive && setPeaks(Object.fromEntries(e)));
    return () => {
      alive = false;
    };
  }, []);
  return peaks;
}

function MiniTransport({ player }: { player: StemPlayer }) {
  const [, force] = useState(0);
  useEffect(() => player.subscribe(() => force((n) => n + 1)), [player]);
  return (
    <button type="button" onClick={() => player.toggle()} aria-label={player.playing ? "Pause demo" : "Play demo"} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-cream-100 text-ink-900 transition-transform hover:scale-[1.05]">
      {player.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-px" />}
    </button>
  );
}

export function WorkspaceDash() {
  const player = useMemo(() => new StemPlayer(), []);
  const peaks = useDemoPeaks();
  const [time, setTime] = useState(0);
  const refs = useRef<Record<string, HTMLAudioElement>>({});
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      setTime(player.time);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      player.destroy();
    };
  }, [player]);
  return (
    <div className="overflow-hidden rounded-panel border border-line-dark bg-ink-950 text-cream-100">
      <div className="flex h-12 items-center gap-3 border-b border-line-dark px-3">
        <MiniTransport player={player} />
        <span className="tnum font-mono text-[11px] text-cream-100/55">
          {Math.floor(time / 60)}:{String(Math.floor(time % 60)).padStart(2, "0")} / 0:30
        </span>
        <span className="ml-auto font-mono text-[10.5px] uppercase tracking-[0.14em] text-cream-100/35">Workspace · live stems</span>
      </div>
      <ul>
        {STEMS.map((s, i) => {
          const mix = player.getMix(s);
          return (
            <li key={s} className="grid grid-cols-[6.5rem_auto_minmax(0,1fr)] items-center gap-2 border-b border-line-dark px-3 py-2 last:border-b-0 sm:grid-cols-[8rem_auto_minmax(0,1fr)]">
              <span className="flex items-center gap-2 text-[12.5px] capitalize">
                <span className="h-2 w-2 rounded-full" style={{ background: colorFor(s, i) }} />
                {s}
              </span>
              <span className="flex gap-1">
                {(["muted", "soloed"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-label={`${k === "muted" ? "Mute" : "Solo"} ${s}`}
                    aria-pressed={mix[k]}
                    onClick={() => player.setMix(s, { [k]: !mix[k] })}
                    className={cn("h-6 w-6 rounded-[5px] border text-[10px] font-semibold", mix[k] ? (k === "muted" ? "border-amber-400/60 bg-amber-400/15 text-amber-200" : "border-emerald-400/60 bg-emerald-400/15 text-emerald-200") : "border-line-dark-strong text-cream-100/55 hover:bg-white/[0.05]")}
                  >
                    {k === "muted" ? "M" : "S"}
                  </button>
                ))}
              </span>
              <MiniWave peaks={peaks[s] ?? null} time={time} color={colorFor(s, i)} onSeek={(t) => player.seek(t)} />
              <audio
                ref={(el) => {
                  if (el && refs.current[s] !== el) {
                    refs.current[s] = el;
                    player.attach(s, el);
                  }
                }}
                src={`/demo/${s}.mp3`}
                preload="metadata"
                className="hidden"
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Static high-contrast peak lane with a playhead. */
function MiniWave({ peaks, time, color, onSeek }: { peaks: number[] | null; time: number; color: string; onSeek: (t: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const W = 900;
  const H = 46;
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx || !peaks?.length) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = W * dpr;
    c.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const mid = H / 2;
    const n = Math.min(peaks.length, W);
    for (let x = 0; x < n; x++) {
      const v = peaks[Math.floor((x / W) * peaks.length)] ?? 0;
      const h = Math.max(1, v * (H - 6));
      const played = x / W <= time / 30;
      ctx.fillStyle = played ? color : `${color}4d`;
      ctx.fillRect(x, mid - h / 2, 1.6, h);
    }
  }, [peaks, time, color]);
  return (
    <canvas
      ref={ref}
      role="slider"
      aria-label="Seek"
      aria-valuemin={0}
      aria-valuemax={30}
      aria-valuenow={Math.round(time)}
      tabIndex={0}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        onSeek(((e.clientX - r.left) / r.width) * 30);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") onSeek(Math.min(30, time + 5));
        if (e.key === "ArrowLeft") onSeek(Math.max(0, time - 5));
      }}
      className="h-[46px] w-full cursor-pointer"
    />
  );
}

export function StudioDash() {
  const peaks = useDemoPeaks();
  const [notes, setNotes] = useState<MidiNote[]>([]);
  const [time, setTime] = useState(0);
  const player = useMemo(() => new StemPlayer(), []);
  useEffect(() => {
    void fetchMidi("/demo/bass.mid").then((m) => setNotes(m.notes));
    let raf = 0;
    const loop = () => {
      setTime(player.time);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      player.destroy();
    };
  }, [player]);
  return (
    <div className="overflow-hidden rounded-panel border border-line-dark bg-ink-950 text-cream-100">
      <div className="flex h-12 items-center gap-3 border-b border-line-dark px-3">
        <MiniTransport player={player} />
        <span className="tnum font-mono text-[11px] text-cream-100/55">
          {Math.floor(time / 60)}:{String(Math.floor(time % 60)).padStart(2, "0")} · 99 BPM · G maj
        </span>
        <span className="ml-auto font-mono text-[10.5px] uppercase tracking-[0.14em] text-cream-100/35">Studio · arrangement</span>
      </div>
      <div className="relative">
        {STEMS.map((s, i) => (
          <div key={s} className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-2 border-b border-line-dark px-3 py-1.5 sm:grid-cols-[8rem_minmax(0,1fr)]">
            <span className="flex items-center gap-2 text-[12px] capitalize">
              <span className="h-2 w-2 rounded-full" style={{ background: colorFor(s, i) }} />
              {s}
            </span>
            <MiniWave peaks={peaks[s] ?? null} time={time} color={colorFor(s, i)} onSeek={(t) => player.seek(t)} />
            <audio
              src={`/demo/${s}.mp3`}
              preload="metadata"
              className="hidden"
              ref={(el) => {
                if (el) player.attach(s, el);
              }}
            />
          </div>
        ))}
        <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-2 px-3 py-2 sm:grid-cols-[8rem_minmax(0,1fr)]">
          <span className="flex items-center gap-2 text-[12px]">
            <span className="h-2 w-2 rounded-full" style={{ background: colorFor("midi") }} />
            Bass MIDI
          </span>
          <MiniMidi notes={notes} time={time} />
        </div>
      </div>
    </div>
  );
}

function MiniMidi({ notes, time }: { notes: MidiNote[]; time: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const W = c.clientWidth;
    const H = 64;
    c.width = W * dpr;
    c.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!notes.length) return;
    let lo = 127;
    let hi = 0;
    for (const n of notes) {
      lo = Math.min(lo, n.pitch);
      hi = Math.max(hi, n.pitch);
    }
    const rows = Math.max(12, hi - lo + 1);
    const rh = H / rows;
    for (const n of notes) {
      const x = (n.start / 30) * W;
      const w = Math.max(2, ((n.end - n.start) / 30) * W);
      ctx.fillStyle = n.start <= time && time < n.end ? "#ff9ecd" : "#ff7ab899";
      ctx.fillRect(x, (hi - n.pitch) * rh, w, Math.max(1.5, rh - 0.5));
    }
  }, [notes, time]);
  return <canvas ref={ref} aria-label={`${notes.length} MIDI notes`} className="h-16 w-full" />;
}

export function LiveDashboards() {
  const [tab, setTab] = useState<"workspace" | "studio">("workspace");
  return (
    <div>
      <div role="tablist" aria-label="Live dashboards" className="mb-6 flex gap-6 border-b border-line">
        {(["workspace", "studio"] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("-mb-px border-b pb-2.5 text-[13.5px] capitalize transition-colors", tab === t ? "border-ink-900 text-ink-900" : "border-transparent text-ink-500 hover:text-ink-900")}>
            {t} dashboard
          </button>
        ))}
      </div>
      {tab === "workspace" ? <WorkspaceDash /> : <StudioDash />}
      <p className="tnum mt-3 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-500">Playable synthesized demo · authored MIDI · local audio</p>
    </div>
  );
}

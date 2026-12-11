"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Group, Panel, Separator } from "react-resizable-panels";
import { colorFor, fetchMidi, type MidiNote } from "@/lib/audio";
import { cn, formatTime } from "@/lib/shared";
import { PianoRoll } from "./audio/piano-roll";
import { StemPlayer } from "./audio/stem-player";
import { Waveform } from "./audio/waveform";
import { Segmented } from "./kit";

const STEMS = ["vocals", "drums", "bass", "other"] as const;

export function StemDemo() {
  const player = useMemo(() => new StemPlayer(), []);
  const [els, setEls] = useState<Record<string, HTMLAudioElement>>({});
  const [peaks, setPeaks] = useState<Record<string, number[]>>({});
  const [midi, setMidi] = useState<Record<string, MidiNote[]>>({});
  const [roll, setRoll] = useState<"bass" | "vocals">("bass");
  const [source, setSource] = useState<"stems" | "mix">("stems");
  const [, force] = useState(0);
  const [time, setTime] = useState(0);
  const [wide, setWide] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  useEffect(() => {
    let alive = true;
    void Promise.all(
      [...STEMS, "mix"].map(async (s) => {
        const r = await fetch(`/demo/${s}.peaks.json`);
        const j = (await r.json()) as { peaks: number[] };
        return [s, j.peaks] as const;
      }),
    ).then((entries) => alive && setPeaks(Object.fromEntries(entries)));
    void Promise.all((["bass", "vocals"] as const).map(async (s) => [s, (await fetchMidi(`/demo/${s}.mid`)).notes] as const)).then(
      (entries) => alive && setMidi(Object.fromEntries(entries)),
    );
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const off = player.subscribe(() => force((n) => n + 1));
    let raf = 0;
    const loop = () => {
      setTime(player.time);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      off();
      cancelAnimationFrame(raf);
      player.destroy();
    };
  }, [player]);

  useEffect(() => {
    for (const s of STEMS) player.setMix(s, { volume: source === "mix" ? 0 : 1 });
    player.setMix("mix", { volume: source === "mix" ? 1 : 0 });
  }, [source, player]);

  const attach = (name: string) => (el: HTMLAudioElement | null) => {
    if (!el || els[name] === el) return;
    player.attach(name, el);
    if (name === "mix") player.setMix("mix", { volume: 0 });
    setEls((prev) => ({ ...prev, [name]: el }));
  };

  const duration = 30;
  const stemsPanel = (
    <div className="flex h-full flex-col">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line-dark px-3">
        <button
          type="button"
          onClick={() => player.toggle()}
          aria-label={player.playing ? "Pause demo" : "Play demo"}
          className="grid h-8 w-8 place-items-center rounded-full bg-cream-100 text-ink-900 transition-transform hover:scale-[1.04]"
        >
          {player.playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-px" />}
        </button>
        <span className="tnum font-mono text-[11px] text-cream-100/60">
          {formatTime(time)} / {formatTime(duration)}
        </span>
        <Segmented
          label="Listen to"
          className="ml-auto"
          value={source}
          onValueChange={(v) => setSource(v as "stems" | "mix")}
          options={[
            { value: "stems", label: "Stems" },
            { value: "mix", label: "Original" },
          ]}
        />
      </div>
      <ul className="flex-1 divide-y divide-line-dark overflow-y-auto">
        {STEMS.map((s) => {
          const m = player.getMix(s);
          return (
            <li key={s} className={cn("grid grid-cols-[4.5rem_auto_minmax(0,1fr)] items-center gap-2 px-3 py-2", source === "mix" && "opacity-40")}>
              <span className="flex items-center gap-2 text-[12.5px] capitalize">
                <span className="h-2 w-2 rounded-full" style={{ background: colorFor(s) }} />
                {s}
              </span>
              <span className="flex gap-1">
                <button type="button" aria-pressed={m.muted} onClick={() => player.setMix(s, { muted: !m.muted })} className={cn("h-6 w-6 rounded-[5px] border text-[10px] font-semibold", m.muted ? "border-amber-400/60 bg-amber-400/15 text-amber-200" : "border-line-dark-strong text-cream-100/60 hover:bg-white/[0.05]")} aria-label={`Mute ${s}`}>
                  M
                </button>
                <button type="button" aria-pressed={m.soloed} onClick={() => player.setMix(s, { soloed: !m.soloed })} className={cn("h-6 w-6 rounded-[5px] border text-[10px] font-semibold", m.soloed ? "border-emerald-400/60 bg-emerald-400/15 text-emerald-200" : "border-line-dark-strong text-cream-100/60 hover:bg-white/[0.05]")} aria-label={`Solo ${s}`}>
                  S
                </button>
              </span>
              <Waveform label={s} media={els[s] ?? null} peaks={peaks[s] ?? null} duration={duration} color={colorFor(s)} height={34} onSeek={(t) => player.seek(t)} />
            </li>
          );
        })}
      </ul>
    </div>
  );

  const rollPanel = (
    <div className="flex h-full flex-col">
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-line-dark px-3">
        <span className="font-mono text-eyebrow uppercase text-cream-100/50">MIDI · Authored demo</span>
        <Segmented
          label="Transcribed stem"
          value={roll}
          onValueChange={(v) => setRoll(v as "bass" | "vocals")}
          options={[
            { value: "bass", label: "Bass" },
            { value: "vocals", label: "Vocals" },
          ]}
        />
      </div>
      <div className="min-h-0 flex-1 p-2">
        <PianoRoll notes={midi[roll] ?? []} duration={duration} time={time} color={colorFor(roll)} label={`${roll} MIDI`} />
      </div>
    </div>
  );

  return (
    <div className="overflow-hidden rounded-panel border border-line-dark bg-ink-950 text-cream-100">
      {[...STEMS, "mix"].map((s) => (
        <audio key={s} ref={attach(s)} src={`/demo/${s}.mp3`} preload="auto" className="hidden" />
      ))}
      <Group key={wide ? "h" : "v"} orientation={wide ? "horizontal" : "vertical"} className={wide ? "h-[340px]" : "h-[620px]"}>
        <Panel defaultSize="58%" minSize="34%">
          {stemsPanel}
        </Panel>
        <Separator className={cn("splitter", wide ? "splitter-v" : "splitter-h")} />
        <Panel defaultSize="42%" minSize="24%">
          {rollPanel}
        </Panel>
      </Group>
    </div>
  );
}

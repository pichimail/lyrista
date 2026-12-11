"use client";

import { Captions, Image as ImageIcon, Loader2, Mic2, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { parseLrc } from "@/lib/audio";
import { cn, formatTime } from "@/lib/shared";
import { artUrl, fetchStt, metadataUrl, runStt, sttUrl, type JobMetadata, type LyricsRecord, type SttData } from "@/lib/worker-client";
import { AppButton } from "../kit";

type Props = { jobId: string; duration: number; time: number };

/** Metadata, cover art, LRCLIB lyrics and faster-whisper word-timed transcription for a job. */
export function MediaPanel({ jobId, duration, time }: Props) {
  const [meta, setMeta] = useState<JobMetadata | null>(null);
  const [artOk, setArtOk] = useState(false);
  const [lyrics, setLyrics] = useState<LyricsRecord | null>(null);
  const [lyricsErr, setLyricsErr] = useState<string | null>(null);
  const [stt, setStt] = useState<SttData | null>(null);
  const [sttBusy, setSttBusy] = useState(false);
  const [sttErr, setSttErr] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch(metadataUrl(jobId))
      .then((r) => (r.ok ? r.json() : null))
      .then((m: JobMetadata | null) => {
        if (alive && m) setMeta(m);
      })
      .catch(() => undefined);
    const img = new Image();
    img.onload = () => alive && setArtOk(true);
    img.src = artUrl(jobId);
    setLyrics(null);
    setLyricsErr("Online lookup is disabled in local mode. Generate a local transcript below.");
    return () => {
      alive = false;
    };
  }, [jobId]);

  const run = async () => {
    setSttBusy(true);
    setSttErr(null);
    try {
      await runStt(jobId, "vocals");
      setStt(await fetchStt(jobId, "vocals"));
    } catch (e) {
      setSttErr(e instanceof Error ? e.message : "Transcription failed.");
    }
    setSttBusy(false);
  };

  const lines: { time: number; text: string }[] = lyrics?.synced ? parseLrc(lyrics.synced) : (lyrics?.plain?.split("\n").filter(Boolean).map((t) => ({ time: -1, text: t })) ?? []);
  const active = lines.reduce((acc, l, i) => (l.time >= 0 && l.time <= time ? i : acc), -1);
  const sttActiveSeg = stt ? stt.segments.findIndex((s) => time >= s.start && time < s.end) : -1;

  return (
    <div className="thin-scroll grid h-full content-start gap-5 overflow-y-auto p-3">
      <section>
        <h3 className="mb-2 font-mono text-eyebrow uppercase text-cream-100/45">Metadata</h3>
        {artOk ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={artUrl(jobId)} alt="Cover art" className="mb-2 h-24 w-24 rounded-lg border border-line-dark object-cover" />
        ) : (
          <p className="mb-2 flex h-10 items-center gap-2 text-[11.5px] text-cream-100/40">
            <ImageIcon className="h-3.5 w-3.5" /> No embedded cover art
          </p>
        )}
        <dl className="tnum grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 font-mono text-[11px]">
          {meta
            ? (
                [
                  ["title", meta.title ?? "—"],
                  ["artist", meta.artist ?? "—"],
                  ["album", meta.album ?? "—"],
                  ["year", meta.date ?? "—"],
                  ["genre", meta.genre ?? "—"],
                  ["source", `${meta.codec ?? "?"} · ${meta.sample_rate ? `${meta.sample_rate / 1000}kHz` : "?"} · ${meta.bitrate ? `${Math.round(meta.bitrate / 1000)} kbps` : "?"} · ${formatTime(meta.duration)}`],
                ] as [string, string][]
              ).map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-cream-100/40">{k}</dt>
                  <dd className="truncate text-cream-100/80" title={v}>
                    {v}
                  </dd>
                </div>
              ))
            : (
              <p className="col-span-2 text-cream-100/40">Reading tags…</p>
            )}
        </dl>
      </section>

      <section>
        <h3 className="mb-2 flex items-center gap-2 font-mono text-eyebrow uppercase text-cream-100/45">
          <Captions className="h-3.5 w-3.5" /> Lyrics · {lyrics?.source ?? "lrclib.net"}
        </h3>
        {lyricsErr ? <p className="text-[12px] text-cream-100/50">{lyricsErr}</p> : null}
        {lyrics ? (
          <>
            <p className="mb-2 text-[12.5px]">
              {lyrics.artist} — {lyrics.title} {lyrics.synced ? <span className="rounded bg-emerald-400/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">SYNCED</span> : <span className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[10px] text-cream-100/50">PLAIN</span>}
            </p>
            <ol className="max-h-44 overflow-y-auto thin-scroll">
              {lines.map((l, i) => (
                <li key={i} className={cn("py-0.5 text-[12.5px]", l.time >= 0 && i === active ? "text-cream-50" : "text-cream-100/45")}>
                  {l.time >= 0 ? <span className="tnum mr-2 font-mono text-[10px] text-cream-100/35">{formatTime(l.time)}</span> : null}
                  {l.text}
                </li>
              ))}
            </ol>
            {lyrics.synced ? (
              <a href={`data:text/plain;charset=utf-8,${encodeURIComponent(lyrics.synced)}`} download={`${lyrics.artist} - ${lyrics.title}.lrc`} className="mt-2 inline-flex h-7 items-center rounded-control border border-line-dark-strong px-2 text-[11.5px] hover:bg-white/[0.05]">
                Download .lrc
              </a>
            ) : null}
          </>
        ) : (
          !lyricsErr && <p className="text-[12px] text-cream-100/40">Looking up lyrics…</p>
        )}
      </section>

      <section>
        <h3 className="mb-2 flex items-center justify-between font-mono text-eyebrow uppercase text-cream-100/45">
          <span className="flex items-center gap-2">
            <Mic2 className="h-3.5 w-3.5" /> Speech · word-timed
          </span>
          <AppButton size="sm" onClick={run} disabled={sttBusy}>
            {sttBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : stt ? <RefreshCw className="h-3.5 w-3.5" /> : <Mic2 className="h-3.5 w-3.5" />}
            {sttBusy ? "Transcribing" : stt ? "Re-run" : "Transcribe vocals"}
          </AppButton>
        </h3>
        {sttErr ? <p role="alert" className="text-[12px] text-[#f3a4a4]">{sttErr}</p> : null}
        {stt ? (
          <>
            <p className="tnum mb-2 font-mono text-[10.5px] text-cream-100/45">
              {stt.model} · {stt.language} · {stt.segments.length} segments · {stt.words.length} words · {stt.seconds}s
            </p>
            <ol className="max-h-44 overflow-y-auto thin-scroll">
              {stt.segments.map((seg, i) => (
                <li key={i} className={cn("py-1 text-[12px] leading-snug", i === sttActiveSeg ? "text-cream-50" : "text-cream-100/50")}>
                  <span className="tnum mr-2 font-mono text-[10px] text-cream-100/35">{formatTime(seg.start)}</span>
                  {seg.words.length ? (
                    seg.words.map((w, j) => (
                      <span key={j} className={cn("rounded px-0.5", time >= w.start && time < w.end ? "bg-[var(--accent)] text-ink-950" : "")} title={`${w.word} @ ${w.start.toFixed(2)}s (p=${w.p})`}>
                        {w.word}{" "}
                      </span>
                    ))
                  ) : (
                    seg.text
                  )}
                </li>
              ))}
            </ol>
            <div className="mt-2 flex gap-2">
              <a href={sttUrl(jobId, "vocals.lrc")} download className="inline-flex h-7 items-center rounded-control border border-line-dark-strong px-2 text-[11.5px] hover:bg-white/[0.05]">
                .lrc
              </a>
              <a href={sttUrl(jobId, "vocals.json")} download className="inline-flex h-7 items-center rounded-control border border-line-dark-strong px-2 text-[11.5px] hover:bg-white/[0.05]">
                .json (words)
              </a>
            </div>
          </>
        ) : (
          <p className="text-[12px] text-cream-100/40">faster-whisper (tiny, int8) runs on the worker — about 0.25× real time on CPU. Words get timestamps for karaoke/pronunciation use.</p>
        )}
      </section>
    </div>
  );
}

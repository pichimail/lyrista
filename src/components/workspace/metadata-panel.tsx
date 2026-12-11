"use client";

import { Disc3, ImageIcon, Loader2 } from "lucide-react";
import { useState } from "react";
import { readMetadata, type MetadataResult } from "@/lib/worker-client";

/** Extracts tags, embedded album art and lyrics from the source file via the worker (mutagen). */
export function MetadataPanel({ jobId }: { jobId: string }) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [meta, setMeta] = useState<MetadataResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setState("loading");
    try {
      setMeta(await readMetadata(jobId));
      setState("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Metadata read failed");
      setState("error");
    }
  };

  if (state === "idle") {
    return (
      <button type="button" onClick={run} className="flex w-full items-center gap-2 rounded-lg border border-line-dark bg-white/[0.03] px-3 py-2.5 text-left text-[12.5px] text-cream-100/70 transition-colors hover:bg-white/[0.06]">
        <Disc3 className="h-4 w-4 shrink-0" />
        Read tags, album art &amp; embedded lyrics
      </button>
    );
  }
  if (state === "loading") {
    return (
      <p className="flex items-center gap-2 px-1 py-2 text-[12.5px] text-cream-100/55">
        <Loader2 className="h-4 w-4 animate-spin" /> Reading file metadata
      </p>
    );
  }
  if (state === "error" || !meta) {
    return (
      <p role="alert" className="border-l border-[#f07272] pl-3 text-[12px] text-[#f3a4a4]">
        {error ?? "No metadata."}
      </p>
    );
  }
  const rows: [string, string | undefined][] = [
    ["Title", meta.title],
    ["Artist", meta.artist],
    ["Album", meta.album],
    ["Date", meta.date],
    ["Genre", meta.genre],
  ];
  const hasTags = rows.some(([, v]) => v);
  return (
    <div className="grid gap-3 rounded-lg border border-line-dark bg-white/[0.03] p-3">
      {meta.pictures[0] ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`data:${meta.pictures[0].mime};base64,${meta.pictures[0].dataBase64}`} alt="Embedded album art" className="h-24 w-24 rounded-md object-cover" />
      ) : (
        <span className="grid h-12 w-12 place-items-center rounded-md bg-white/[0.06] text-cream-100/40">
          <ImageIcon className="h-5 w-5" />
        </span>
      )}
      {hasTags ? (
        <dl className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-3 gap-y-1 font-mono text-[11px]">
          {rows.filter(([, v]) => v).map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-cream-100/40">{k}</dt>
              <dd className="truncate text-cream-100/85" title={v}>
                {v}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-[11.5px] text-cream-100/40">No tags in this source (the demo is a re-encoded clip).</p>
      )}
      {meta.lyrics ? (
        <details className="text-[12px]">
          <summary className="cursor-pointer text-cream-100/70">Embedded lyrics</summary>
          <p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-line text-cream-100/60">{meta.lyrics}</p>
        </details>
      ) : null}
    </div>
  );
}

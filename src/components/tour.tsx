"use client";

import { useState } from "react";
import { WorkspaceDash, StudioDash } from "./live-dashboards";
import { cn } from "@/lib/shared";

const VIEWS = [
  { id: "workspace", label: "Workspace", src: "/images/workspace.jpg", alt: "Workspace showing four separated stems with waveforms and a MIDI piano roll", caption: "Upload → stems → MIDI" },
  { id: "studio", label: "Studio", src: "/images/studio.jpg", alt: "Studio timeline with stem tracks, a MIDI track and a mixer", caption: "Arrange → mix → export" },
];

/** Real screenshots of the two apps, captured from a Demucs job. */
export function Tour() {
  const [id, setId] = useState("workspace");
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const view = VIEWS.find((v) => v.id === id) ?? VIEWS[0];
  return (
    <div>
      <div role="tablist" aria-label="Product views" className="flex gap-6 border-b border-line">
        {VIEWS.map((v) => (
          <button key={v.id} type="button" role="tab" aria-selected={id === v.id} onClick={() => setId(v.id)} className={cn("-mb-px border-b pb-2.5 text-[13.5px] transition-colors", id === v.id ? "border-ink-900 text-ink-900" : "border-transparent text-ink-500 hover:text-ink-900")}>
            {v.label}
          </button>
        ))}
      </div>
      <figure className="mt-6">
        <div className="overflow-hidden rounded-panel border border-ink-900 bg-ink-950">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {failed[view.id] ? (view.id === "workspace" ? <WorkspaceDash /> : <StudioDash />) : <img key={view.id} src={view.src} alt={view.alt} width={1440} height={900} loading="lazy" onError={() => setFailed(old => ({...old,[view.id]:true}))} className="h-auto w-full" />}
        </div>
        <figcaption className="mt-3 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-500">{view.caption}</figcaption>
      </figure>
    </div>
  );
}

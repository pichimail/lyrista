import type { Metadata } from "next";
import { Suspense } from "react";
import { StudioApp } from "@/components/studio/studio";

export const metadata: Metadata = { title: "Studio", description: "Multitrack browser DAW for stems and MIDI, powered by Tone.js." };

export default function StudioPage() {
  return (
    <>
      <h1 className="sr-only">Studio</h1>
      <Suspense fallback={<div className="grid flex-1 place-items-center text-[12.5px] text-cream-100/50">Loading studio</div>}>
        <StudioApp />
      </Suspense>
    </>
  );
}

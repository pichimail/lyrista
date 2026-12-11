import type { Metadata } from "next";
import { DocView } from "@/components/doc-view";

export const metadata: Metadata = { title: "Docs", description: "Install, self-host and build on Lyrista: Demucs stems, Basic Pitch MIDI and the worker API." };

export default function DocsIndex() {
  return <DocView slug="" />;
}

import type { Metadata } from "next";
import { WorkspaceApp } from "@/components/workspace/workspace";

export const metadata: Metadata = { title: "Workspace", description: "Upload a track, separate stems with Demucs, transcribe MIDI with Basic Pitch." };

export default function WorkspacePage() {
  return (
    <>
      <h1 className="sr-only">Workspace</h1>
      <WorkspaceApp />
    </>
  );
}

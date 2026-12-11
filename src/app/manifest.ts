import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Lyrista — Stems and MIDI",
    short_name: "Lyrista",
    description: "Self-hosted AI music studio: Demucs stems, Basic Pitch MIDI, browser DAW.",
    start_url: "/workspace",
    display: "standalone",
    background_color: "#141011",
    theme_color: "#820f1e",
    icons: [
      { src: "/icon", sizes: "256x256", type: "image/png" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}

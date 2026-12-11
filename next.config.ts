import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pagefind"],
  async redirects() {
    return [
      { source: "/models", destination: "/docs/models/demucs", permanent: false },
      { source: "/use-cases", destination: "/features", permanent: false },
      { source: "/legal/:doc(terms|privacy|cookies)", destination: "/:doc", permanent: true },
      { source: "/legal", destination: "/terms", permanent: true },
      { source: "/listen", destination: "/studio", permanent: false },
      { source: "/:old(charts|artists|genres|radio|lyrics|playlists|open-source)/:rest*", destination: "/", permanent: false },
    ];
  },
};

export default nextConfig;

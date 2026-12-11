import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  const s = 5;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#820f1e" }}>
        <div style={{ width: 24 * s, height: 24 * s, position: "relative", transform: "rotate(45deg)", display: "flex" }}>
          {[
            { left: 9.1 * s, top: 1.2 * s, w: 5.8 * s, h: 9.2 * s },
            { left: 9.1 * s, top: 13.6 * s, w: 5.8 * s, h: 9.2 * s },
            { left: 1.2 * s, top: 9.1 * s, w: 9.2 * s, h: 5.8 * s },
            { left: 13.6 * s, top: 9.1 * s, w: 9.2 * s, h: 5.8 * s },
          ].map((p, i) => (
            <div key={i} style={{ position: "absolute", left: p.left, top: p.top, width: p.w, height: p.h, borderRadius: 2.9 * s, background: "#f6efe7" }} />
          ))}
        </div>
      </div>
    ),
    size,
  );
}

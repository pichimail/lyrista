import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;

function stroke(p: P): P {
  return {
    width: 16,
    height: 16,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
    ...p,
  };
}

export const PlayIcon = (p: P) => (
  <svg {...stroke(p)} stroke="none" fill="currentColor">
    <path d="M7.5 4.9v14.2a1 1 0 0 0 1.52.86l11.4-7.1a1 1 0 0 0 0-1.72L9.02 4.04A1 1 0 0 0 7.5 4.9Z" />
  </svg>
);
export const PauseIcon = (p: P) => (
  <svg {...stroke(p)} stroke="none" fill="currentColor">
    <rect x="6" y="4.5" width="4.2" height="15" rx="1.2" />
    <rect x="13.8" y="4.5" width="4.2" height="15" rx="1.2" />
  </svg>
);
export const NextIcon = (p: P) => (
  <svg {...stroke(p)} stroke="none" fill="currentColor">
    <path d="M5 5.6v12.8a.9.9 0 0 0 1.38.76l9.6-6.4a.9.9 0 0 0 0-1.52l-9.6-6.4A.9.9 0 0 0 5 5.6Z" />
    <rect x="17" y="5" width="2.6" height="14" rx="1" />
  </svg>
);
export const PrevIcon = (p: P) => (
  <svg {...stroke(p)} stroke="none" fill="currentColor">
    <path d="M19 5.6v12.8a.9.9 0 0 1-1.38.76l-9.6-6.4a.9.9 0 0 1 0-1.52l9.6-6.4A.9.9 0 0 1 19 5.6Z" />
    <rect x="4.4" y="5" width="2.6" height="14" rx="1" />
  </svg>
);
export const VolumeIcon = (p: P) => (
  <svg {...stroke(p)}>
    <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" />
    <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a7.8 7.8 0 0 1 0 11" />
  </svg>
);
export const MuteIcon = (p: P) => (
  <svg {...stroke(p)}>
    <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" />
    <path d="m16 9.5 5 5M21 9.5l-5 5" />
  </svg>
);
export const SearchIcon = (p: P) => (
  <svg {...stroke(p)}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m20 20-4.2-4.2" />
  </svg>
);
export const ArrowRightIcon = (p: P) => (
  <svg {...stroke(p)}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);
export const ArrowUpRightIcon = (p: P) => (
  <svg {...stroke(p)}>
    <path d="M7 17 17 7M8 7h9v9" />
  </svg>
);
export const PlusIcon = (p: P) => (
  <svg {...stroke(p)}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);
export const CloseIcon = (p: P) => (
  <svg {...stroke(p)}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);
export const MenuIcon = (p: P) => (
  <svg {...stroke(p)}>
    <path d="M4 8h16M4 16h10" />
  </svg>
);
export const CheckIcon = (p: P) => (
  <svg {...stroke(p)}>
    <path d="m5 12.5 4.2 4.2L19 7" />
  </svg>
);
export const CopyIcon = (p: P) => (
  <svg {...stroke(p)}>
    <rect x="8.5" y="8.5" width="11" height="11" rx="2" />
    <path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5" />
  </svg>
);
export const ExpandIcon = (p: P) => (
  <svg {...stroke(p)}>
    <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
  </svg>
);
export const TrashIcon = (p: P) => (
  <svg {...stroke(p)}>
    <path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.8 12.2h9.4l.8-12.2" />
  </svg>
);
export const LinkIcon = (p: P) => (
  <svg {...stroke(p)}>
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
    <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
  </svg>
);
export const DownloadIcon = (p: P) => (
  <svg {...stroke(p)}>
    <path d="M12 4v11M7 10.5l5 5 5-5M5 19.5h14" />
  </svg>
);
export const RadioIcon = (p: P) => (
  <svg {...stroke(p)}>
    <circle cx="12" cy="12" r="2" />
    <path d="M8.2 15.8a5.4 5.4 0 0 1 0-7.6M15.8 8.2a5.4 5.4 0 0 1 0 7.6M5.4 18.6a9.3 9.3 0 0 1 0-13.2M18.6 5.4a9.3 9.3 0 0 1 0 13.2" />
  </svg>
);
export const QueueIcon = (p: P) => (
  <svg {...stroke(p)}>
    <path d="M4 6h12M4 11h12M4 16h7M16 14.5v5l4-2.5z" />
  </svg>
);

export function SpinnerIcon(p: P) {
  return (
    <svg {...stroke(p)} className={`animate-spin ${p.className ?? ""}`}>
      <path d="M12 3a9 9 0 1 0 9 9" />
    </svg>
  );
}

/** Lyrista wordmark glyph: four petals, as seen in the Hero 04 navigation. */
export function LogoMark(p: P) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...p}>
      <g transform="rotate(45 12 12)">
        <rect x="9.1" y="1.2" width="5.8" height="9.2" rx="2.9" />
        <rect x="9.1" y="13.6" width="5.8" height="9.2" rx="2.9" />
        <rect x="1.2" y="9.1" width="9.2" height="5.8" rx="2.9" />
        <rect x="13.6" y="9.1" width="9.2" height="5.8" rx="2.9" />
      </g>
    </svg>
  );
}

/** The stacked-bar mark printed on the record label. */
export function LabelMark(p: P) {
  return (
    <svg viewBox="0 0 40 40" fill="currentColor" aria-hidden="true" {...p}>
      <path d="M11 5.5h21.5l-4.6 7.6H6.4z" />
      <path d="M8.6 16.2h19.2l-4.6 7.6H4z" />
      <path d="M13.2 26.9h22.8l-4.6 7.6H8.6z" />
    </svg>
  );
}

export function Eq({ paused, className }: { paused?: boolean; className?: string }) {
  return (
    <span className={`eq ${paused ? "paused" : ""} ${className ?? ""}`} aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}

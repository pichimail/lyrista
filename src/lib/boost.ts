/* Shared WebAudio gain graph so HTML audio can be amplified beyond the <audio> 100% cap (up to 200%). */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
const sources = new WeakMap<HTMLAudioElement, MediaElementAudioSourceNode>();
let boost = 1;

export function attachBoost(el: HTMLAudioElement) {
  if (typeof window === "undefined") return;
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = boost;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") void ctx.resume();
    if (!sources.has(el)) {
      const node = ctx.createMediaElementSource(el);
      node.connect(master!);
      sources.set(el, node);
    }
  } catch {
    /* MediaElementSource already bound or WebAudio unavailable: element output stays direct. */
  }
}

export async function resumeBoost() { if (ctx?.state === "suspended") await ctx.resume().catch(() => undefined); }

export function setBoost(value: number) {
  boost = Math.max(0, Math.min(2, value));
  if (ctx && master && ctx.state !== "closed") master.gain.setTargetAtTime(boost, ctx.currentTime, 0.03);
}

if (typeof window !== "undefined") {
  window.addEventListener("lyrista:boost", (e) => setBoost((e as CustomEvent<number>).detail));
}

"use client";

/*
 * Hero 04 — rebuilt from the OriginKit "hero-04" section (Ring Gallery).
 * The record idles, can be scratched/flung with a pointer, and its label opens the Workspace.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { LabelMark } from "./icons";

const CARD_COUNT = 24;

const PALETTES = [["#eabf75", "#814633"], ["#e97c67", "#641d35"], ["#97c0b0", "#23575d"], ["#9c9dd5", "#43365b"], ["#d6a55b", "#584025"], ["#f0ded3", "#634d52"]];

function RingRecord({ onLabel }: { onLabel: () => void }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const rotRef = useRef<HTMLDivElement>(null);
  const drag = useRef({ active: false, last: 0, lastT: 0 });
  const motion = useRef({ angle: 0, vel: 5 });

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("reduce-motion");
    if (reduce) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const m = motion.current;
      if (!drag.current.active) {
        m.vel += ((reduce ? 0 : 5) - m.vel) * Math.min(1, dt * 1.4);
        m.angle = (m.angle + m.vel * dt) % 360;
      }
      if (rotRef.current) rotRef.current.style.transform = `rotate(${m.angle}deg)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const angleOf = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = wrapRef.current?.getBoundingClientRect();
    return r ? (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI : 0;
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("[data-record-label]")) return;
    drag.current = { active: true, last: angleOf(e), lastT: performance.now() };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d.active) return;
    const a = angleOf(e);
    let delta = a - d.last;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    const now = performance.now();
    const m = motion.current;
    m.angle += delta;
    m.vel = Math.max(-720, Math.min(720, (delta / (Math.max(8, now - d.lastT) / 1000)) * 0.7 + m.vel * 0.3));
    d.last = a;
    d.lastT = now;
    if (rotRef.current) rotRef.current.style.transform = `rotate(${m.angle}deg)`;
  };
  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag.current.active) return;
    drag.current.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  return (
    <div ref={wrapRef} className="record cursor-grab select-none active:cursor-grabbing" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag}>
      <div ref={rotRef} className="record-rot" aria-hidden>
        <div className="record-base" />
        {Array.from({ length: CARD_COUNT }, (_, i) => (
          <div key={i} className="ring-card" style={{ "--a": `${(360 / CARD_COUNT) * i}deg`, "--art-hi": PALETTES[i % PALETTES.length][0], "--art-lo": PALETTES[i % PALETTES.length][1], "--art-angle": `${37 + i * 17}deg` } as CSSProperties}>
            <span className="ring-art" />
          </div>
        ))}
        <div className="vinyl" />
        <div className="vinyl-label">
          <LabelMark className="h-[30%] w-[30%]" />
        </div>
      </div>
      <button type="button" data-record-label onClick={onLabel} aria-label="Open the Workspace" className="record-hit" />
    </div>
  );
}

export function Hero04() {
  const router = useRouter();
  return (
    <section className="bg-crimson-tex relative isolate flex min-h-[min(740px,calc(100svh-100px))] flex-col overflow-hidden text-cream-100">
      <div className="flex flex-1 items-center justify-center px-4 pb-6 pt-8 sm:pt-12">
        <RingRecord onLabel={() => router.push("/workspace")} />
      </div>
      <div className="mx-auto grid w-full max-w-[1200px] gap-6 px-5 pb-10 sm:px-8 md:grid-cols-[1.25fr_1fr] md:items-end md:gap-10 md:pb-14">
        <h1 className="font-serif text-display tracking-[-0.012em]">
          Spin Any Track <br className="hidden sm:block" />
          Into Stems and MIDI.
        </h1>
        <div className="md:max-w-[21rem] md:justify-self-end">
          <p className="text-[14px] leading-relaxed text-cream-100">Demucs splits the mix. Basic Pitch writes the notes. Your hardware, open models.</p>
          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <Link href="/workspace" className="btn btn-ink">
              Open Workspace
            </Link>
            <Link href="/docs/quickstart" className="btn btn-ghost">
              Self-host it
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

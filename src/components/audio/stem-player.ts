/* Keeps N <audio> elements in lock-step (play/pause/seek) with per-stem gain, mute and solo. */

import { attachBoost, resumeBoost } from "@/lib/boost";

export type StemMix = { volume: number; muted: boolean; soloed: boolean };

export class StemPlayer {
  private els = new Map<string, HTMLAudioElement>();
  private mix = new Map<string, StemMix>();
  private listeners = new Set<() => void>();
  private sync: ReturnType<typeof setInterval> | null = null;
  playing = false;

  attach(name: string, el: HTMLAudioElement) {
    this.els.set(name, el);
    attachBoost(el);
    if (!this.mix.has(name)) this.mix.set(name, { volume: 1, muted: false, soloed: false });
    el.onended = () => {
      if (el === this.master) {
        this.pause();
        this.seek(0);
      }
    };
    el.onloadedmetadata = () => this.emit();
    this.apply();
  }

  detach(name: string) {
    this.els.delete(name);
  }

  get master(): HTMLAudioElement | undefined {
    return this.els.values().next().value;
  }

  get time() {
    return this.master?.currentTime ?? 0;
  }

  get duration() {
    let d = 0;
    for (const el of this.els.values()) if (Number.isFinite(el.duration)) d = Math.max(d, el.duration);
    return d;
  }

  getMix(name: string): StemMix {
    return this.mix.get(name) ?? { volume: 1, muted: false, soloed: false };
  }

  setMix(name: string, patch: Partial<StemMix>) {
    this.mix.set(name, { ...this.getMix(name), ...patch });
    this.apply();
    this.emit();
  }

  async play() {
    await resumeBoost();
    const t = this.time;
    for (const el of this.els.values()) if (Math.abs(el.currentTime - t) > 0.02) el.currentTime = t;
    this.playing = true;
    this.emit();
    const results = await Promise.allSettled([...this.els.values()].map((el) => el.play()));
    if (!results.some((r) => r.status === "fulfilled")) { this.pause(); return; }
    this.startSync();
  }

  pause() {
    for (const el of this.els.values()) el.pause();
    this.playing = false;
    this.stopSync();
    this.emit();
  }

  toggle() {
    if (this.playing) this.pause();
    else void this.play();
  }

  seek(t: number) {
    const clamped = Math.max(0, Math.min(t, this.duration || t));
    for (const el of this.els.values()) el.currentTime = clamped;
    this.emit();
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  destroy() {
    this.pause();
    this.els.clear();
    this.listeners.clear();
  }

  private apply() {
    const anySolo = [...this.mix.values()].some((m) => m.soloed);
    for (const [name, el] of this.els) {
      const m = this.getMix(name);
      el.volume = Math.max(0, Math.min(1, m.volume));
      el.muted = m.muted || (anySolo && !m.soloed);
    }
  }

  private startSync() {
    this.stopSync();
    this.sync = setInterval(() => {
      const m = this.master;
      if (!m) return;
      for (const el of this.els.values()) if (el !== m && Math.abs(el.currentTime - m.currentTime) > 0.045) el.currentTime = m.currentTime;
    }, 500);
  }

  private stopSync() {
    if (this.sync) clearInterval(this.sync);
    this.sync = null;
  }

  private emit() {
    this.listeners.forEach((fn) => fn());
  }
}

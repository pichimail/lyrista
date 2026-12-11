/* Keeps N <audio> elements in lock-step (play/pause/seek) with per-stem gain, mute and solo,
   plus A/B looping, playback rate, an "original mix" bypass, 200% boost and a real Web Audio
   analysis bus (spectrum + stereo levels + time-domain) for the visualisers. */

export type StemMix = { volume: number; muted: boolean; soloed: boolean };
export type LoopRange = { on: boolean; a: number; b: number };

const MIX = "mix";

export class StemPlayer {
  private els = new Map<string, HTMLAudioElement>();
  private mix = new Map<string, StemMix>();
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private ticks = 0;
  private ctx: AudioContext | null = null;
  private gainNodes = new Map<string, GainNode>();
  private bus: GainNode | null = null;
  private splitter: ChannelSplitterNode | null = null;
  private spectrumAnalyser: AnalyserNode | null = null;
  private scopeAnalyser: AnalyserNode | null = null;
  private channelAnalyser: AnalyserNode[] = [];
  rate = 1;
  boost = 1;
  original = false;
  playing = false;
  loop: LoopRange = { on: false, a: 0, b: 0 };

  attach(name: string, el: HTMLAudioElement) {
    this.els.set(name, el);
    if (!this.mix.has(name)) this.mix.set(name, { volume: 1, muted: false, soloed: false });
    el.playbackRate = this.rate;
    el.onended = () => {
      if (el !== this.master) return;
      if (this.loop.on && this.loop.b > this.loop.a) {
        this.seek(this.loop.a);
        void this.play();
      } else {
        this.pause();
        this.seek(0);
      }
    };
    el.onloadedmetadata = () => this.emit();
    this.route(name, el);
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

  /** Stems that are currently audible with their gain in dB — the spec for a server-side mix render. */
  audible(names: string[]): Record<string, number> {
    const anySolo = names.some((n) => this.getMix(n).soloed);
    const out: Record<string, number> = {};
    for (const n of names) {
      const m = this.getMix(n);
      if (m.muted || m.volume <= 0.001 || (anySolo && !m.soloed)) continue;
      out[n] = Math.max(-60, Math.round(20 * Math.log10(m.volume) * 100) / 100);
    }
    return out;
  }

  setRate(rate: number) {
    this.rate = rate;
    for (const el of this.els.values()) {
      el.playbackRate = rate;
      (el as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
    }
    this.emit();
  }

  setOriginal(on: boolean) {
    this.original = on;
    this.apply();
    this.emit();
  }

  setLoop(patch: Partial<LoopRange>) {
    this.loop = { ...this.loop, ...patch };
    this.emit();
  }

  /** >1.0 needs Web Audio: HTMLMediaElement.volume caps at 1. */
  setBoost(boost: number) {
    this.boost = boost;
    this.apply();
    this.emit();
  }

  /** Analysis bus. Always through Web Audio so the visualisers read the real signal. */
  private ensureBus() {
    if (this.bus) return;
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.bus = this.ctx.createGain();
    this.spectrumAnalyser = this.ctx.createAnalyser();
    this.spectrumAnalyser.fftSize = 2048;
    this.spectrumAnalyser.smoothingTimeConstant = 0.72;
    this.scopeAnalyser = this.ctx.createAnalyser();
    this.scopeAnalyser.fftSize = 2048;
    this.splitter = this.ctx.createChannelSplitter(2);
    this.channelAnalyser = [this.ctx.createAnalyser(), this.ctx.createAnalyser()];
    for (const a of this.channelAnalyser) a.fftSize = 2048;
    this.bus.connect(this.ctx.destination);
    this.bus.connect(this.spectrumAnalyser);
    this.bus.connect(this.scopeAnalyser);
    this.bus.connect(this.splitter);
    this.splitter.connect(this.channelAnalyser[0], 0);
    this.splitter.connect(this.channelAnalyser[1], 1);
  }

  private route(name: string, el: HTMLAudioElement) {
    if (!this.ctx) {
      // No analysis bus yet: plain element volume (boost capped at 1).
      const effective = this.effectiveGain(name);
      el.volume = Math.max(0, Math.min(1, effective));
      el.muted = effective === 0;
      return;
    }
    let g = this.gainNodes.get(name);
    if (!g) {
      try {
        const src = this.ctx.createMediaElementSource(el);
        g = this.ctx.createGain();
        src.connect(g);
        g.connect(this.bus!);
        this.gainNodes.set(name, g);
      } catch {
        return; // element already routed; keep last gain
      }
    }
    g.gain.value = this.effectiveGain(name);
    el.muted = false;
    el.volume = 1;
  }

  private effectiveGain(name: string) {
    if (name === MIX) return this.original ? 1 : 0;
    const m = this.getMix(name);
    const anySolo = [...this.mix.entries()].some(([n, mm]) => n !== MIX && mm.soloed);
    if (this.original || m.muted || (anySolo && !m.soloed)) return 0;
    return Math.min(2, m.volume * this.boost);
  }

  async play() {
    const t = this.time;
    this.ensureBus();
    if (this.ctx?.state === "suspended") await this.ctx.resume().catch(() => undefined);
    for (const el of this.els.values()) {
      if (Math.abs(el.currentTime - t) > 0.02) el.currentTime = t;
      el.playbackRate = this.rate;
    }
    this.apply();
    this.playing = true;
    this.emit();
    await Promise.all([...this.els.values()].map((el) => el.play().catch(() => undefined)));
    this.startTimer();
  }

  pause() {
    for (const el of this.els.values()) el.pause();
    this.playing = false;
    this.stopTimer();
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

  /* ------------------------------------------------------------- analysis */

  /** Magnitude spectrum mapped to 48 log-spaced bands, 0..1. */
  spectrum(bands = 48): Float32Array | null {
    const a = this.spectrumAnalyser;
    if (!a) return null;
    const raw = new Uint8Array(a.frequencyBinCount);
    a.getByteFrequencyData(raw);
    const nyquist = (this.ctx?.sampleRate ?? 44100) / 2;
    const out = new Float32Array(bands);
    for (let i = 0; i < bands; i++) {
      const lo = Math.floor(Math.pow(nyquist, (i / bands) ** 1.7) / 4);
      const hi = Math.max(lo + 1, Math.floor(Math.pow(nyquist, ((i + 1) / bands) ** 1.7) / 4));
      let sum = 0;
      for (let k = lo; k < Math.min(hi, raw.length); k++) sum += raw[k];
      out[i] = Math.min(1, sum / (hi - lo) / 210);
    }
    return out;
  }

  /** Time-domain samples, -1..1. */
  wave(): Float32Array | null {
    const a = this.scopeAnalyser;
    if (!a) return null;
    const out = new Float32Array(a.fftSize);
    a.getFloatTimeDomainData(out);
    return out;
  }

  /** Peak and RMS per channel, 0..1. */
  levels(): { peak: [number, number]; rms: [number, number] } {
    const out = { peak: [0, 0] as [number, number], rms: [0, 0] as [number, number] };
    this.channelAnalyser.forEach((a, c) => {
      const buf = new Float32Array(a.fftSize);
      a.getFloatTimeDomainData(buf);
      let peak = 0;
      let sum = 0;
      for (const v of buf) {
        peak = Math.max(peak, Math.abs(v));
        sum += v * v;
      }
      out.peak[c] = peak;
      out.rms[c] = Math.sqrt(sum / buf.length);
    });
    return out;
  }

  private apply() {
    for (const [name, el] of this.els) this.route(name, el);
  }

  private startTimer() {
    this.stopTimer();
    this.timer = setInterval(() => {
      const m = this.master;
      if (!m) return;
      const { on, a, b } = this.loop;
      if (on && b > a + 0.05 && m.currentTime >= b) {
        this.seek(a);
        return;
      }
      if (++this.ticks % 12 === 0) {
        for (const el of this.els.values()) if (el !== m && Math.abs(el.currentTime - m.currentTime) > 0.045) el.currentTime = m.currentTime;
      }
    }, 40);
  }

  private stopTimer() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private emit() {
    this.listeners.forEach((fn) => fn());
  }
}

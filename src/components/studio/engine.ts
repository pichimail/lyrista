"use client";

/* Tone.js engine. Per track: Channel → EQ filters → drive/chorus/phaser/compressor → dry + reverb/delay sends + meter.
   Master: gain → limiter → destination, with an FFT analyser for the visualiser. */
import * as Tone from "tone";
import { blockPeaks, type MidiNote } from "@/lib/audio";
import { useStudio, type Clip, type Project, type Track } from "./store";

type Disposable = { dispose: () => unknown };
type Chain = {
  channel: Tone.Channel;
  lp: Tone.Filter;
  hp: Tone.Filter;
  drive: Tone.Distortion;
  chorus: Tone.Chorus;
  phaser: Tone.Phaser;
  comp: Tone.Compressor;
  dry: Tone.Gain;
  rev: Tone.Gain;
  dly: Tone.Gain;
  meter: Tone.Meter;
  reverb: Tone.Freeverb;
  delay: Tone.FeedbackDelay;
};

const SYNTH = { oscillator: { type: "triangle" as const }, envelope: { attack: 0.005, decay: 0.2, sustain: 0.35, release: 0.35 }, volume: -12 };

function scheduleTrack(track: Track, dest: Tone.InputNode, buffers: Map<string, AudioBuffer>, gains: Map<string, Tone.Gain> | null, out: Disposable[]) {
  for (const clip of track.clips) {
    if (clip.kind === "audio" && clip.source) {
      const buf = buffers.get(clip.source);
      if (!buf) continue;
      const gain = new Tone.Gain(clip.gain).connect(dest);
      gains?.set(clip.id, gain);
      const player = new Tone.Player({ url: buf, fadeIn: clip.fadeIn, fadeOut: clip.fadeOut, playbackRate: clip.rate }).connect(gain);
      player.sync().start(clip.start, clip.offset, Math.max(0.01, Math.min(clip.duration, (buf.duration - clip.offset) / clip.rate)));
      out.push(player, gain);
    } else if (clip.kind === "midi" && clip.notes?.length) {
      const synth = new Tone.PolySynth(Tone.Synth, SYNTH).connect(dest);
      const events = clip.notes.filter((n) => n.start < clip.duration).map((n) => [clip.start + n.start, n] as [number, MidiNote]);
      const part = new Tone.Part<[number, MidiNote]>((time, n) => {
        synth.triggerAttackRelease(Tone.Frequency(n.pitch + clip.transpose, "midi").toFrequency(), Math.max(0.04, n.end - n.start), time, Math.max(0.05, Math.min(1, n.velocity)));
      }, events).start(0);
      out.push(part, synth);
    }
  }
}

function buildChain(track: Track, dest: Tone.InputNode): Chain {
  const channel = new Tone.Channel({ volume: track.gain, pan: track.pan, mute: track.mute, solo: track.solo });
  const lp = new Tone.Filter({ type: "lowpass", frequency: track.fx.lpf, Q: 0.7 });
  const hp = new Tone.Filter({ type: "highpass", frequency: track.fx.hpf, Q: 0.7 });
  const drive = new Tone.Distortion({ distortion: track.fx.drive, wet: track.fx.drive > 0 ? Math.min(0.8, track.fx.drive + 0.2) : 0 });
  const chorus = new Tone.Chorus({ frequency: 1.4, delayTime: 4.5, depth: 0.55, wet: track.fx.chorus }).start();
  const phaser = new Tone.Phaser({ frequency: 0.6, octaves: 3, baseFrequency: 350, wet: track.fx.phaser });
  const comp = new Tone.Compressor({ threshold: -18, ratio: 1 + track.fx.comp * 5, attack: 0.004, release: 0.18 });
  const dry = new Tone.Gain(1).connect(dest);
  const reverb = new Tone.Freeverb({ roomSize: 0.72, dampening: 3200, wet: 1 }).connect(dest);
  const delay = new Tone.FeedbackDelay({ delayTime: "8n.", feedback: 0.32, wet: 1 }).connect(dest);
  const rev = new Tone.Gain(track.fx.reverb).connect(reverb);
  const dly = new Tone.Gain(track.fx.delay).connect(delay);
  const meter = new Tone.Meter({ smoothing: 0.8 });

  channel.chain(lp, hp, drive, chorus, phaser, comp);
  comp.connect(dry);
  comp.connect(rev);
  comp.connect(dly);
  comp.connect(meter);
  return { channel, lp, hp, drive, chorus, phaser, comp, dry, rev, dly, meter, reverb, delay };
}

function disposeChain(c: Chain) {
  [c.channel, c.lp, c.hp, c.drive, c.chorus, c.phaser, c.comp, c.dry, c.rev, c.dly, c.meter, c.reverb, c.delay].forEach((n) => n.dispose());
}

const to01 = (v: number | number[]) => {
  const db = Array.isArray(v) ? Math.max(...v) : v;
  return Math.max(0, Math.min(1, (db + 60) / 60));
};

export class StudioEngine {
  buffers = new Map<string, AudioBuffer>();
  peaks = new Map<string, Float32Array>();
  private chains = new Map<string, Chain>();
  private clipGains = new Map<string, Tone.Gain>();
  private scheduled: Disposable[] = [];
  private masterGain = new Tone.Gain(1);
  private limiter = new Tone.Limiter(-1);
  private masterMeter = new Tone.Meter({ smoothing: 0.8 });
  private analyser = new Tone.Analyser("fft", 64);
  private click = new Tone.MembraneSynth({ volume: -16 }).connect(this.masterGain);
  private clickLoop: Tone.Loop;
  private beat = 0;

  constructor() {
    this.masterGain.connect(this.limiter);
    this.limiter.toDestination();
    this.limiter.connect(this.masterMeter);
    this.masterGain.connect(this.analyser);
    this.clickLoop = new Tone.Loop((time) => {
      if (!useStudio.getState().metronome) return;
      this.click.triggerAttackRelease(this.beat++ % 4 === 0 ? 1500 : 1000, 0.03, time, 0.6);
    }, "4n").start(0);
  }

  get transport() {
    return Tone.getTransport();
  }
  get playing() {
    return this.transport.state === "started";
  }
  get position() {
    return this.transport.seconds;
  }

  async resume() {
    await Tone.start();
  }

  async load(key: string, data: ArrayBuffer) {
    const buf = await Tone.getContext().decodeAudioData(data);
    this.buffers.set(key, buf);
    this.peaks.set(key, blockPeaks(buf));
    return buf.duration;
  }

  setMaster(v: number) {
    this.masterGain.gain.value = v;
  }

  level01(id: string) {
    const c = this.chains.get(id);
    return c ? to01(c.meter.getValue()) : 0;
  }

  masterLevel01() {
    return to01(this.masterMeter.getValue());
  }

  spectrum(): Float32Array {
    return this.analyser.getValue() as Float32Array;
  }

  /** Live parameter updates: mixer, FX and clip gain without rescheduling. */
  updateMix(project: Project) {
    const ids = new Set(project.tracks.map((t) => t.id));
    for (const [id, chain] of this.chains) {
      if (!ids.has(id)) {
        disposeChain(chain);
        this.chains.delete(id);
      }
    }
    for (const t of project.tracks) {
      let c = this.chains.get(t.id);
      if (!c) {
        c = buildChain(t, this.masterGain);
        this.chains.set(t.id, c);
      }
      c.channel.volume.value = t.gain;
      c.channel.pan.value = t.pan;
      c.channel.mute = t.mute;
      c.channel.solo = t.solo;
      c.lp.frequency.value = t.fx.lpf;
      c.hp.frequency.value = t.fx.hpf;
      c.drive.distortion = t.fx.drive;
      c.drive.wet.value = t.fx.drive > 0 ? Math.min(0.8, t.fx.drive + 0.2) : 0;
      c.chorus.wet.value = t.fx.chorus;
      c.phaser.wet.value = t.fx.phaser;
      c.comp.ratio.value = 1 + t.fx.comp * 5;
      c.rev.gain.value = t.fx.reverb;
      c.dly.gain.value = t.fx.delay;
      for (const clip of t.clips) {
        const g = this.clipGains.get(clip.id);
        if (g) g.gain.value = clip.gain;
      }
    }
  }

  schedule(project: Project) {
    this.scheduled.forEach((d) => d.dispose());
    this.scheduled = [];
    this.clipGains.clear();
    const t = this.transport;
    t.bpm.value = project.bpm;
    t.loop = project.loop.on && project.loop.end > project.loop.start;
    t.loopStart = project.loop.start;
    t.loopEnd = project.loop.end;
    this.updateMix(project);
    for (const track of project.tracks) {
      const chain = this.chains.get(track.id);
      if (chain) scheduleTrack(track, chain.channel, this.buffers, this.clipGains, this.scheduled);
    }
  }

  play(project: Project, from: number) {
    this.schedule(project);
    this.transport.seconds = Math.max(0, from);
    this.transport.start("+0.05");
  }

  pause() {
    this.transport.pause();
  }

  seek(t: number) {
    this.transport.seconds = Math.max(0, t);
  }

  /** Offline render of the mix, or of one track (mute/solo ignored). */
  async render(project: Project, duration: number, trackId?: string): Promise<AudioBuffer> {
    const buffers = this.buffers;
    const tracks = trackId ? project.tracks.filter((t) => t.id === trackId) : project.tracks;
    const master = useStudio.getState().master;
    const rendered = await Tone.Offline(
      ({ transport }) => {
        transport.bpm.value = project.bpm;
        const bus = new Tone.Gain(master).connect(new Tone.Limiter(-1).toDestination());
        for (const t of tracks) {
          scheduleTrack({ ...t, mute: trackId ? false : t.mute, solo: trackId ? false : t.solo }, buildChain({ ...t, mute: trackId ? false : t.mute, solo: trackId ? false : t.solo }, bus).channel, buffers, null, []);
        }
        transport.start(0);
      },
      duration,
      2,
      44100,
    );
    const out = rendered.get();
    if (!out) throw new Error("Render produced no audio.");
    return out;
  }

  dispose() {
    this.transport.stop();
    this.scheduled.forEach((d) => d.dispose());
    this.chains.forEach(disposeChain);
    this.clickLoop.dispose();
    this.click.dispose();
    this.masterGain.dispose();
    this.limiter.dispose();
    this.masterMeter.dispose();
    this.analyser.dispose();
    this.scheduled = [];
    this.chains.clear();
    this.clipGains.clear();
  }
}

export type { Clip };

"use client";

/* Tone.js engine.
   Per track:  clips -> input -> EQ3 -> Compressor -> Channel (gain/pan/mute/solo) -> master
                                                        '-> reverb send / delay send -> master
   Master:     Gain -> (Limiter) -> destination, with a stereo meter tap.
   The same graph builders are used live and inside Tone.Offline, so exports match what you hear. */
import * as Tone from "tone";
import { blockPeaks, type MidiNote } from "@/lib/audio";
import { PLUGIN_IDS, type PluginId, type Project, type Track } from "./store";

type Disposable = { dispose: () => unknown };
type Nodes = { input: Tone.Gain; eq: Tone.EQ3; comp: Tone.Compressor; plugins: Partial<Record<PluginId, { node: Tone.Distortion | Tone.Chorus | Tone.Phaser | Tone.BitCrusher | Tone.AutoFilter | Tone.Tremolo; gain: Tone.Gain }>>; channel: Tone.Channel; rev: Tone.Gain; del: Tone.Gain }
type Bus = { master: Tone.Gain; limiter: Tone.Limiter; reverb: Tone.Reverb; delay: Tone.FeedbackDelay; analyser: Tone.Analyser; scope: Tone.Analyser; limited: boolean | null };

const ENVELOPE = { attack: 0.005, decay: 0.2, sustain: 0.35, release: 0.35 };

function routeMaster(bus: Bus, limited: boolean) {
  bus.master.disconnect();
  if (limited) bus.master.connect(bus.limiter);
  else bus.master.toDestination();
  bus.limited = limited;
}

function applyBus(bus: Bus, p: Project) {
  bus.master.gain.value = Tone.dbToGain(p.master.gain);
  bus.delay.delayTime.value = Math.min(1.9, (60 / p.bpm) * 0.75);
  bus.delay.feedback.value = p.fx.feedback;
  if (Math.abs(Number(bus.reverb.decay) - p.fx.decay) > 0.01) bus.reverb.decay = p.fx.decay;
  if (bus.limited !== p.master.limiter) routeMaster(bus, p.master.limiter);
}

function makeBus(p: Project): Bus {
  const master = new Tone.Gain(1);
  const limiter = new Tone.Limiter(-1).toDestination();
  const reverb = new Tone.Reverb({ decay: p.fx.decay, wet: 1 }).connect(master);
  const delay = new Tone.FeedbackDelay({ delayTime: 0.25, feedback: p.fx.feedback, wet: 1, maxDelay: 2 }).connect(master);
  const analyser = new Tone.Analyser("fft", 128);
  master.connect(analyser);
  const scope = new Tone.Analyser("waveform", 1024);
  master.connect(scope);
  const bus: Bus = { master, limiter, reverb, delay, analyser, scope, limited: null };
  applyBus(bus, p);
  return bus;
}

function makePlugin(id: PluginId): { node: Tone.Distortion | Tone.Chorus | Tone.Phaser | Tone.BitCrusher | Tone.AutoFilter | Tone.Tremolo; gain: Tone.Gain } {
  const gain = new Tone.Gain(0);
  let node: Tone.Distortion | Tone.Chorus | Tone.Phaser | Tone.BitCrusher | Tone.AutoFilter | Tone.Tremolo;
  switch (id) {
    case "distortion":
      node = new Tone.Distortion(0.4);
      break;
    case "chorus":
      node = new Tone.Chorus(2.5, 4, 0.5);
      break;
    case "phaser":
      node = new Tone.Phaser({ frequency: 1.2, octaves: 3, baseFrequency: 350 });
      break;
    case "bitcrusher":
      node = new Tone.BitCrusher(4);
      break;
    case "autofilter":
      node = new Tone.AutoFilter({ frequency: 400, baseFrequency: 200, octaves: 4 }).start();
      break;
    default:
      node = new Tone.Tremolo(6, 0.5).start();
  }
  node.connect(gain);
  return { node, gain };
}

function makeNodes(bus: Bus): Nodes {
  const input = new Tone.Gain(1);
  const eq = new Tone.EQ3();
  const comp = new Tone.Compressor({ threshold: 0, ratio: 1, attack: 0.01, release: 0.2 });
  const plugins: Nodes["plugins"] = {};
  for (const id of PLUGIN_IDS) plugins[id] = makePlugin(id);
  const channel = new Tone.Channel();
  const rev = new Tone.Gain(0);
  const del = new Tone.Gain(0);
  // dry path
  comp.connect(channel);
  // wet path: each enabled plugin feeds the channel through its wet gain
  for (const id of PLUGIN_IDS) {
    const p = plugins[id]!;
    comp.connect(p.node as never);
    p.gain.connect(channel);
  }
  channel.connect(bus.master);
  channel.connect(rev);
  channel.connect(del);
  rev.connect(bus.reverb);
  del.connect(bus.delay);
  return { input, eq, comp, plugins, channel, rev, del };
}

function applyNodes(n: Nodes, t: Track) {
  n.eq.low.value = t.eq.low;
  n.eq.mid.value = t.eq.mid;
  n.eq.high.value = t.eq.high;
  n.comp.threshold.value = t.comp.on ? t.comp.threshold : 0;
  n.comp.ratio.value = t.comp.on ? 4 : 1;
  for (const id of PLUGIN_IDS) {
    const p = n.plugins[id];
    if (!p) continue;
    const st = t.plugins[id] ?? { on: false, amount: 0.3 };
    p.gain.gain.value = st.on ? st.amount : 0;
    const node = p.node;
    if (node instanceof Tone.Distortion) node.distortion = 0.1 + st.amount * 0.8;
    else if (node instanceof Tone.BitCrusher) node.bits.value = Math.max(1, Math.round(8 - st.amount * 7));
    else if (node instanceof Tone.Chorus) node.wet.value = st.amount;
    else if (node instanceof Tone.Phaser) node.wet.value = st.amount;
    else if (node instanceof Tone.AutoFilter) (node.frequency as unknown as { value: number }).value = 200 + st.amount * 3000;
    else if (node instanceof Tone.Tremolo) node.depth.value = st.amount;
  }
  n.channel.volume.value = t.gain;
  n.channel.pan.value = t.pan;
  n.channel.mute = t.mute;
  n.channel.solo = t.solo;
  n.rev.gain.value = t.reverb;
  n.del.gain.value = t.delay;
}

function disposeNodes(n: Nodes) {
  for (const node of [n.input, n.eq, n.comp, n.channel, n.rev, n.del]) node.dispose();
  for (const p of Object.values(n.plugins)) {
    if (!p) continue;
    p.node.dispose();
    p.gain.dispose();
  }
}

function scheduleTrack(track: Track, input: Tone.Gain, buffers: Map<string, AudioBuffer>, out: Disposable[]) {
  for (const clip of track.clips) {
    let dest: Tone.Gain = input;
    if (clip.gain) {
      dest = new Tone.Gain(Tone.dbToGain(clip.gain)).connect(input);
      out.push(dest);
    }
    if (clip.kind === "audio" && clip.source) {
      const buf = buffers.get(clip.source);
      if (!buf) continue;
      const player = new Tone.Player(buf).connect(dest);
      player.fadeIn = clip.fadeIn;
      player.fadeOut = clip.fadeOut;
      if (clip.reverse) player.reverse = true;
      const length = Math.min(clip.duration, buf.duration - clip.offset);
      // Tone applies fadeOut after the given duration, so shorten it to keep the fade inside the clip.
      player.sync().start(clip.start, clip.offset, Math.max(0.01, length - clip.fadeOut));
      out.push(player);
    } else if (clip.kind === "midi" && clip.notes?.length) {
      const synth = new Tone.PolySynth(Tone.Synth, { oscillator: { type: track.wave } as { type: "triangle" }, envelope: ENVELOPE, volume: -12 }).connect(dest);
      const events = clip.notes.filter((n) => n.start < clip.duration).map((n) => [clip.start + n.start, n] as [number, MidiNote]);
      const part = new Tone.Part<[number, MidiNote]>((time, n) => {
        synth.triggerAttackRelease(Tone.Frequency(n.pitch, "midi").toFrequency(), Math.max(0.04, n.end - n.start), time, Math.max(0.05, Math.min(1, n.velocity)));
      }, events).start(0);
      out.push(part, synth);
    }
  }
}

export class StudioEngine {
  buffers = new Map<string, AudioBuffer>();
  peaks = new Map<string, Float32Array>();
  rendering = false;
  private nodes = new Map<string, Nodes>();
  private bus: Bus | null = null;
  private meter: Tone.Meter | null = null;
  private scheduled: Disposable[] = [];
  private live: ReturnType<typeof Tone.getTransport> | null = null;

  /** The live transport, captured once so offline renders (which swap Tone's global context) can't hijack it. */
  get transport() {
    return (this.live ??= Tone.getTransport());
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

  /** Time-domain samples, -1..1 (oscilloscope). */
  wave(): Float32Array | null {
    if (!this.bus || this.rendering) return null;
    const v = this.bus.scope.getValue() as Float32Array;
    return v instanceof Float32Array ? v : null;
  }

  /** Peak and RMS per channel, 0..1, from the master waveform. */
  levels(): { peak: [number, number]; rms: [number, number] } {
    const w = this.wave();
    let peak = 0;
    let sum = 0;
    if (w) for (const v of w) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
    const rms = w ? Math.sqrt(sum / w.length) : 0;
    return { peak: [peak, peak], rms: [rms, rms] };
  }

  /** FFT bins from the master analyser (normalised 0..1), for the visualiser. */
  spectrum(): Float32Array | null {
    if (!this.bus || this.rendering) return null;
    const v = this.bus.analyser.getValue() as Float32Array;
    const out = new Float32Array(48);
    const step = Math.max(1, Math.floor(v.length / 48));
    for (let i = 0; i < 48; i++) out[i] = Math.min(1, Math.max(0, (v[i * step] + 140) / 140));
    return out;
  }

  /** Left/right level in dBFS at the master bus. */
  meterDb(): [number, number] {
    const v = this.meter?.getValue();
    if (Array.isArray(v)) return [v[0] ?? -Infinity, v[1] ?? v[0] ?? -Infinity];
    return [v ?? -Infinity, v ?? -Infinity];
  }

  updateMix(project: Project) {
    if (this.rendering) return;
    void this.transport;
    if (!this.bus) {
      this.bus = makeBus(project);
      this.meter = new Tone.Meter({ channelCount: 2, smoothing: 0.8 });
      this.bus.master.connect(this.meter);
    }
    applyBus(this.bus, project);
    const ids = new Set(project.tracks.map((t) => t.id));
    for (const [id, n] of this.nodes) {
      if (!ids.has(id)) {
        disposeNodes(n);
        this.nodes.delete(id);
      }
    }
    for (const t of project.tracks) {
      let n = this.nodes.get(t.id);
      if (!n) {
        n = makeNodes(this.bus);
        this.nodes.set(t.id, n);
      }
      applyNodes(n, t);
    }
  }

  schedule(project: Project) {
    if (this.rendering) return;
    this.scheduled.forEach((d) => d.dispose());
    this.scheduled = [];
    const t = this.transport;
    t.bpm.value = project.bpm;
    t.loop = project.loop.on && project.loop.end > project.loop.start;
    t.loopStart = project.loop.start;
    t.loopEnd = project.loop.end;
    this.updateMix(project);
    for (const track of project.tracks) {
      const n = this.nodes.get(track.id);
      if (n) scheduleTrack(track, n.input, this.buffers, this.scheduled);
    }
    if (project.metronome) {
      const beat = 60 / project.bpm;
      const click = new Tone.Synth({ oscillator: { type: "square" }, envelope: { attack: 0.001, decay: 0.03, sustain: 0, release: 0.01 }, volume: -14 }).toDestination();
      const loop = new Tone.Loop((time) => {
        const n = Math.round(t.getSecondsAtTime(time) / beat);
        click.triggerAttackRelease(n % 4 === 0 ? 1760 : 1175, 0.03, time);
      }, beat).start(0);
      this.scheduled.push(loop, click);
    }
  }

  play(project: Project, from: number) {
    if (this.rendering) return;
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

  /** Offline render of the whole mix, or of a single track (ignoring its mute/solo). Includes FX and master. */
  async render(project: Project, duration: number, trackId?: string): Promise<AudioBuffer> {
    const buffers = this.buffers;
    const tracks = trackId ? project.tracks.filter((t) => t.id === trackId) : project.tracks;
    void this.transport;
    this.rendering = true;
    try {
      const rendered = await Tone.Offline(
        async ({ transport }) => {
          transport.bpm.value = project.bpm;
          const bus = makeBus(project);
          await bus.reverb.ready;
          const sink: Disposable[] = [];
          for (const t of tracks) {
            const n = makeNodes(bus);
            applyNodes(n, trackId ? { ...t, mute: false, solo: false } : t);
            scheduleTrack(t, n.input, buffers, sink);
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
    } finally {
      this.rendering = false;
    }
  }

  dispose() {
    this.transport.stop();
    this.scheduled.forEach((d) => d.dispose());
    this.nodes.forEach(disposeNodes);
    this.scheduled = [];
    this.nodes.clear();
  }
}

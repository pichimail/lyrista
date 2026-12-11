# Native plugin rack

Browser-native only. No VST3/AU/CLAP/LV2 hosting is claimed or possible in this environment.

## Graph
```
clip gain · fades · reverse
   └─▶ track EQ3 ─▶ compressor ─▶ [plugin rack wet path] ─▶ channel (gain/pan/mute/solo)
                                                              ├─▶ master ─▶ limiter ─▶ out
                                                              ├─▶ reverb send
                                                              └─▶ delay send (tempo-synced)
```
Dry path is always connected; each plugin feeds the channel through its own wet gain, so bypass is a
gain change, not a graph rebuild.

## Implemented (working DSP)
| Plugin | Node | Params |
| --- | --- | --- |
| Drive | `Tone.Distortion` | amount → distortion 0.1–0.9 |
| Chorus | `Tone.Chorus` | amount → wet |
| Phaser | `Tone.Phaser` | amount → wet |
| Crush | `Tone.BitCrusher` | amount → bits 8→1 |
| Wah | `Tone.AutoFilter` | amount → LFO rate 200–3200 Hz |
| Tremolo | `Tone.Tremolo` | amount → depth |
Plus per-track EQ3 (±12 dB), compressor, reverb send, delay send; master gain, limiter (−1 dB), meter.

## Controls
Knobs (drag vertical, arrow keys), ghost toggles, sliders. State serialises inside the project JSON
and is restored by `normalizeProject`.

## Not implemented
8-band parametric EQ, multiband compressor, gate/expander/de-esser, convolution reverb with licensed
IRs, ping-pong delay, tape/saturation, flanger, pitch shifter, independent time stretch, pitch
correction, spectral EQ, stereo width/mono compatibility/phase correlation, loudness meter,
gain-reduction meters, preset save/load, A/B, copy/paste settings, automation lanes, reorder,
duplicate-in-rack, detailed editor, WAM/Faust loading.

import { clamp } from "#/math.ts";
import type { Serving } from "./pantry.ts";

export type Bus = "music" | "effects";
export type Lane = "score" | "back" | "front" | "blow";

const OPEN = 20_000;
const VEILED = 520;
export const UNITY = 0.8;
const MAKEUP = 1.32;
const SAFE = 0.92;
const TRIM: Record<Bus, number> = { music: 0.5, effects: 0.66 };
const ECHO = 0.5;
const STILL: Record<Lane, readonly [light: number, heavy: number]> = {
  score: [0.6, 0.22],
  back: [0.5, 0.12],
  front: [0.75, 0.3],
  blow: [1, 1],
};
const STILLS = { from: 0.05, full: 0.17, into: 0.006, back: 0.07 } as const;
const BREATH = { lowest: 210, least: 0.02, hush: 0.1, back: 0.012 } as const;
const YIELD = { into: 0.012, back: 0.18 } as const;

const softened = (knee: number, room: number) =>
  Float32Array.from({ length: 2049 }, (_, at) => {
    const x = (at - 1024) / 1024;
    const loud = Math.abs(x);
    return Math.sign(x) * (loud < knee ? loud : knee + room * Math.tanh((loud - knee) / room));
  });
const SOFT = softened(0.64, 0.16);
const LAST = softened(0.78, 0.06);

interface Strip {
  input: GainNode;
  veil: BiquadFilterNode;
  breath: BiquadFilterNode;
  hush: GainNode;
  still: GainNode;
  duck: GainNode;
}

const DULLED: readonly Lane[] = ["score", "back", "front"];

export class Rig {
  readonly context: BaseAudioContext;
  readonly echo: GainNode;
  readonly #lanes: Record<Lane, Strip>;
  readonly #levels: Record<Bus, GainNode>;
  #veiled = false;

  constructor(context: BaseAudioContext) {
    this.context = context;
    const gain = (value = 1) => new GainNode(context, { gain: value });
    this.#levels = { music: gain(TRIM.music), effects: gain(TRIM.effects) };
    const { music, effects } = this.#levels;
    this.#lanes = {
      score: this.#strip(music),
      back: this.#strip(effects),
      front: this.#strip(effects),
      blow: this.#strip(effects),
    };
    this.echo = gain();
    const squash = new DynamicsCompressorNode(context, {
      threshold: -11,
      ratio: 3,
      knee: 9,
      attack: 0.005,
      release: 0.16,
    });
    const soft = new WaveShaperNode(context, { curve: SOFT, oversample: "4x" });
    const last = new WaveShaperNode(context, { curve: LAST });
    music.connect(squash);
    effects.connect(squash);
    squash
      .connect(gain(MAKEUP))
      .connect(soft)
      .connect(last)
      .connect(gain(SAFE))
      .connect(context.destination);
  }

  #strip(out: AudioNode): Strip {
    const { context } = this;
    const lid = () => new BiquadFilterNode(context, { type: "lowpass", frequency: OPEN, Q: 0.4 });
    const gain = () => new GainNode(context);
    const strip = {
      input: gain(),
      veil: lid(),
      breath: lid(),
      hush: gain(),
      still: gain(),
      duck: gain(),
    };
    const { input, veil, breath, hush, still, duck } = strip;
    input.connect(veil).connect(breath).connect(hush).connect(still).connect(duck).connect(out);
    return strip;
  }

  lane(lane: Lane): AudioNode {
    return this.#lanes[lane].input;
  }

  async furnish(left: Serving, right: Serving): Promise<void> {
    const { sampleRate } = this.context;
    const room = new OfflineAudioContext(2, Math.ceil(left.secs * sampleRate), sampleRate);
    const merge = new ChannelMergerNode(room, { numberOfInputs: 2 });
    for (const [side, { buffer, at, secs }] of [left, right].entries()) {
      const source = new AudioBufferSourceNode(room, { buffer });
      source.connect(merge, 0, side);
      source.start(0, at, secs);
    }
    merge.connect(room.destination);
    const canyon = new ConvolverNode(this.context, { buffer: await room.startRendering() });
    this.echo
      .connect(canyon)
      .connect(new GainNode(this.context, { gain: ECHO }))
      .connect(this.#lanes.front.input);
  }

  level(bus: Bus, share: number): void {
    this.#levels[bus].gain.setTargetAtTime(
      TRIM[bus] * (clamp(share, 0, 1) / UNITY) ** 1.6,
      this.context.currentTime,
      0.03,
    );
  }

  veil(on: boolean): void {
    if (on === this.#veiled) return;
    this.#veiled = on;
    for (const lane of DULLED)
      this.#lanes[lane].veil.frequency.setTargetAtTime(
        on ? VEILED : OPEN,
        this.context.currentTime,
        on ? 0.05 : 0.12,
      );
  }

  yield(at: number, deep: number, secs: number): void {
    for (const [lane, share] of [
      ["score", deep],
      ["back", deep * 0.75 + 0.25],
    ] as const) {
      const { gain } = this.#lanes[lane].duck;
      gain.cancelScheduledValues(at);
      gain.setTargetAtTime(share, at, YIELD.into);
      gain.setTargetAtTime(1, at + secs, YIELD.back);
    }
  }

  still(secs: number, late = 0): void {
    const at = this.context.currentTime + late;
    const share = clamp((secs - STILLS.from) / (STILLS.full - STILLS.from), 0, 1);
    for (const lane of DULLED) {
      const [light, heavy] = STILL[lane];
      const { gain } = this.#lanes[lane].still;
      gain.cancelScheduledValues(at);
      gain.setTargetAtTime(light + (heavy - light) * share, at, STILLS.into);
      gain.setTargetAtTime(1, at + secs, STILLS.back);
    }
  }

  inhale(secs: number, depth: number): void {
    const at = this.context.currentTime;
    const [shut, out] = [at + secs - BREATH.hush, at + secs];
    for (const lane of DULLED) {
      const { breath, hush } = this.#lanes[lane];
      const [lid, { gain }] = [breath.frequency, hush];
      lid.cancelScheduledValues(at);
      lid.setValueAtTime(OPEN, at);
      lid.exponentialRampToValueAtTime(OPEN * (BREATH.lowest / OPEN) ** depth, shut);
      lid.setTargetAtTime(OPEN, out, BREATH.back);
      gain.cancelScheduledValues(at);
      gain.setValueAtTime(1, at);
      gain.linearRampToValueAtTime(1 - 0.4 * depth, shut);
      gain.setTargetAtTime(1 - (1 - BREATH.least) * depth, shut, BREATH.back);
      gain.setTargetAtTime(1, out, BREATH.back);
    }
  }
}

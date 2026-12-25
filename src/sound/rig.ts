import { clamp } from "#/math.ts";

export type Bus = "music" | "effects";

const OPEN = 20_000;
const VEILED = 620;
const CURVE = Float32Array.from({ length: 2049 }, (_, at) => {
  const x = (at - 1024) / 1024;
  const loud = Math.abs(x);
  return Math.sign(x) * (loud < 0.7 ? loud : 0.7 + 0.185 * Math.tanh((loud - 0.7) / 0.185));
});

export class Rig {
  readonly context: BaseAudioContext;
  readonly score: GainNode;
  readonly front: GainNode;
  readonly back: GainNode;
  readonly #levels: Record<Bus, GainNode>;
  readonly #veil: BiquadFilterNode;
  #veiled = false;

  constructor(context: BaseAudioContext) {
    this.context = context;
    const gain = (value = 1) => new GainNode(context, { gain: value });
    this.score = gain();
    this.front = gain();
    this.back = gain();
    this.#levels = { music: gain(), effects: gain() };
    this.#veil = new BiquadFilterNode(context, { type: "lowpass", frequency: OPEN, Q: 0.4 });
    const squash = new DynamicsCompressorNode(context, {
      threshold: -12,
      ratio: 3,
      knee: 9,
      attack: 0.004,
      release: 0.16,
    });
    const top = new WaveShaperNode(context, { curve: CURVE, oversample: "4x" });
    this.score.connect(this.#veil).connect(this.#levels.music).connect(squash);
    this.front.connect(this.#levels.effects);
    this.back.connect(this.#levels.effects);
    this.#levels.effects.connect(squash);
    squash.connect(gain(0.8)).connect(top).connect(context.destination);
  }

  level(bus: Bus, share: number): void {
    this.#levels[bus].gain.setTargetAtTime(
      clamp(share, 0, 1) ** 1.6,
      this.context.currentTime,
      0.03,
    );
  }

  veil(on: boolean): void {
    if (on === this.#veiled) return;
    this.#veiled = on;
    this.#veil.frequency.setTargetAtTime(
      on ? VEILED : OPEN,
      this.context.currentTime,
      on ? 0.05 : 0.12,
    );
  }
}

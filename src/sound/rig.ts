import { clamp } from "#/math.ts";

export type Bus = "music" | "effects";

const OPEN = 20_000;
const VEILED = 620;
export const UNITY = 0.8;
const MAKEUP = 1.32;
const SAFE = 0.92;
const TRIM: Record<Bus, number> = { music: 0.56, effects: 1 };
const softened = (knee: number, room: number) =>
  Float32Array.from({ length: 2049 }, (_, at) => {
    const x = (at - 1024) / 1024;
    const loud = Math.abs(x);
    return Math.sign(x) * (loud < knee ? loud : knee + room * Math.tanh((loud - knee) / room));
  });
const SOFT = softened(0.64, 0.16);
const LAST = softened(0.78, 0.06);

const DEEP = 0.5;
const SPOKEN_OVER = 0.55;
const ATTENDED = { score: 0.45, back: 0.5 };

function dip({ gain }: GainNode, share: number, at: number, secs: number): void {
  gain.cancelScheduledValues(at);
  gain.setTargetAtTime(share, at, 0.012);
  gain.setTargetAtTime(1, at + secs, 0.18);
}

export class Rig {
  readonly context: BaseAudioContext;
  readonly score: GainNode;
  readonly front: GainNode;
  readonly back: GainNode;
  readonly voice: GainNode;
  readonly #levels: Record<Bus, GainNode>;
  readonly #veils: readonly BiquadFilterNode[];
  readonly #ducks: readonly [score: GainNode, back: GainNode, voice: GainNode];
  readonly #hushes: readonly [score: GainNode, back: GainNode];
  #veiled = false;

  constructor(context: BaseAudioContext) {
    this.context = context;
    const gain = (value = 1) => new GainNode(context, { gain: value });
    this.score = gain();
    this.front = gain();
    this.back = gain();
    this.voice = gain();
    this.#levels = { music: gain(TRIM.music), effects: gain(TRIM.effects) };
    const veil = () => new BiquadFilterNode(context, { type: "lowpass", frequency: OPEN, Q: 0.4 });
    this.#veils = [veil(), veil()];
    this.#ducks = [gain(), gain(), gain()];
    this.#hushes = [gain(), gain()];
    const squash = new DynamicsCompressorNode(context, {
      threshold: -12,
      ratio: 3,
      knee: 9,
      attack: 0.004,
      release: 0.16,
    });
    const soft = new WaveShaperNode(context, { curve: SOFT, oversample: "4x" });
    const last = new WaveShaperNode(context, { curve: LAST });
    const [scoreVeil, backVeil] = this.#veils as [BiquadFilterNode, BiquadFilterNode];
    const [scoreDuck, backDuck, voiceDuck] = this.#ducks;
    const [scoreHush, backHush] = this.#hushes;
    const { music, effects } = this.#levels;
    this.score.connect(scoreVeil).connect(scoreDuck).connect(scoreHush).connect(music);
    this.back.connect(backVeil).connect(backDuck).connect(backHush).connect(effects);
    this.voice.connect(voiceDuck).connect(effects);
    this.front.connect(effects);
    music.connect(squash);
    effects.connect(squash);
    squash
      .connect(gain(MAKEUP))
      .connect(soft)
      .connect(last)
      .connect(gain(SAFE))
      .connect(context.destination);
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
    for (const { frequency } of this.#veils)
      frequency.setTargetAtTime(on ? VEILED : OPEN, this.context.currentTime, on ? 0.05 : 0.12);
  }

  yield(at: number, deep: number, secs: number): void {
    const [score, back, voice] = this.#ducks;
    dip(score, deep, at, secs);
    dip(back, deep * 0.75 + 0.25, at, secs);
    if (deep < DEEP) dip(voice, SPOKEN_OVER, at, secs);
  }

  attend(at: number, secs: number): void {
    const [score, back] = this.#hushes;
    dip(score, ATTENDED.score, at, secs);
    dip(back, ATTENDED.back, at, secs);
  }
}

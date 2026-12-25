import { clamp } from "#/math.ts";

const CALM = 7;
const RATE = 44;
const MOST = 2.2;
const NEAR = 14;
const FAR = 46;

export class Tremor {
  share = 1;
  side = 0;
  rise = 0;
  roll = 0;
  #power = 0;
  #age = 0;

  jolt(power: number, away: number): void {
    const felt = power * (1 - clamp((away - NEAR) / (FAR - NEAR), 0, 1));
    if (felt > this.#power * 0.6) this.#age = 0;
    this.#power = Math.min(MOST, Math.max(felt, this.#power + felt * 0.35));
  }

  step(secs: number): void {
    this.#age += secs;
    this.#power *= Math.exp(-secs * CALM);
    const deep = this.#power * this.share;
    const beat = this.#age * RATE;
    this.side = Math.sin(beat * 0.83 + 0.5) * deep * 0.24;
    this.rise = -Math.cos(beat) * deep * 0.34;
    this.roll = Math.sin(beat * 0.61) * deep * 0.006;
  }
}

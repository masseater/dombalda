import type { V } from "#/render/index.ts";

export class Dice {
  #seed: number;

  constructor(seed: number) {
    this.#seed = seed;
  }

  roll(from = 0, to = 1): number {
    this.#seed = (this.#seed * 48271) % 2147483647;
    return from + (to - from) * (this.#seed / 2147483647);
  }

  sign(): number {
    return this.roll() > 0.5 ? 1 : -1;
  }

  way(flat = 1): V {
    const turn = this.roll(0, Math.PI * 2);
    const rise = this.roll(-1, 1) * flat;
    const out = Math.sqrt(1 - rise * rise);
    return [Math.cos(turn) * out, rise, Math.sin(turn) * out];
  }

  pick<T>(from: readonly T[]): T {
    return from[Math.min(from.length - 1, Math.floor(this.roll() * from.length))]!;
  }
}

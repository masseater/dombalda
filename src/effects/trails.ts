import { SOFT, type Knot, type Ribbons } from "./ribbons.ts";
import type { V } from "#/render/index.ts";

interface Step {
  at: V;
  wide: number;
  age: number;
}

interface Swept {
  steps: Step[];
  fed: boolean;
  seed: number;
}

const LIFE = 0.75;
const GAP = 0.6;

export class Trails {
  readonly #swept = new Map<object, Swept>();
  readonly #tint: V;
  #count = 0;

  constructor(tint: V) {
    this.#tint = tint;
  }

  add(owner: object, at: V, wide: number): V | null {
    let swept = this.#swept.get(owner);
    if (!swept)
      this.#swept.set(owner, (swept = { steps: [], fed: true, seed: this.#count++ * 0.37 }));
    swept.fed = true;
    const last = swept.steps.at(-1);
    const gone: V | null = last
      ? [at[0] - last.at[0], at[1] - last.at[1], at[2] - last.at[2]]
      : null;
    if (!gone || Math.hypot(...gone) > GAP) swept.steps.push({ at, wide, age: 0 });
    return gone;
  }

  step(secs: number): void {
    for (const [owner, swept] of this.#swept) {
      for (const each of swept.steps) {
        each.age += secs;
        each.wide += each.wide * 0.9 * secs;
      }
      while (swept.steps[0] && swept.steps[0].age > LIFE) swept.steps.shift();
      if (!swept.steps.length && !swept.fed) this.#swept.delete(owner);
      swept.fed = false;
    }
  }

  draw(ribbons: Ribbons): void {
    for (const { steps, seed } of this.#swept.values()) {
      const n = steps.length - 1;
      const knots = steps.map(({ at, wide, age }, i): Knot => ({
        at,
        wide,
        tint: this.#tint,
        alpha: 0.5 * (1 - age / LIFE) ** 1.4 * Math.min(1, i / 2, (n - i) / 2 + 0.35),
      }));
      ribbons.lay(knots, SOFT, seed);
    }
  }

  clear(): void {
    this.#swept.clear();
  }
}

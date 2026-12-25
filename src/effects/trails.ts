import type { Vector3 } from "three/webgpu";
import { kept } from "./near.ts";
import { SOFT, type Knot, type Ribbons } from "./ribbons.ts";
import { air, lin, type V } from "#/render/index.ts";

interface Step {
  at: V;
  wide: number;
  age: number;
}

interface Swept {
  steps: Step[];
  fed: boolean;
  seed: number;
  cloth: Cloth;
}

interface Cloth {
  soil: V;
  life: number;
  thick: number;
  spread: number;
}

export const EARTH: Cloth = { soil: lin(0x9a8a72), life: 0.8, thick: 0.62, spread: 0.9 };
export const POWDER: Cloth = { soil: lin(0x9d978b), life: 0.5, thick: 0.42, spread: 2.6 };
export const SAND: Cloth = { soil: lin(0xb8ab93), life: 0.42, thick: 0.6, spread: 1.7 };
const GAP = 0.6;

export class Trails {
  readonly #swept = new Map<object, Swept>();
  #count = 0;

  add(owner: object, at: V, wide: number, cloth = EARTH): V | null {
    let swept = this.#swept.get(owner);
    if (!swept) {
      swept = { steps: [], fed: true, seed: this.#count++ * 0.37, cloth };
      this.#swept.set(owner, swept);
    }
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
        each.wide += each.wide * swept.cloth.spread * secs;
      }
      while (swept.steps[0] && swept.steps[0].age > swept.cloth.life) swept.steps.shift();
      if (!swept.steps.length && !swept.fed) this.#swept.delete(owner);
      swept.fed = false;
    }
  }

  draw(ribbons: Ribbons, eye: Vector3): void {
    for (const { steps, seed, cloth } of this.#swept.values()) {
      const tint = air.lit(cloth.soil);
      const n = steps.length - 1;
      const knots = steps.map(({ at, wide, age }, i): Knot => ({
        at,
        wide,
        tint,
        alpha:
          cloth.thick *
          (1 - age / cloth.life) *
          Math.min(1, i / 3, (n - i) / 2 + 0.35) *
          kept(Math.hypot(at[0] - eye.x, at[1] - eye.y, at[2] - eye.z)),
      }));
      ribbons.lay(knots, SOFT, seed);
    }
  }

  clear(): void {
    this.#swept.clear();
  }
}

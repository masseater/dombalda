import { Vector3 } from "three/webgpu";
import type { Effects } from "#/effects/index.ts";
import type { Dice } from "#/rules/index.ts";
import { Wires } from "./wires.ts";
import type { End } from "./wires.ts";

interface Spit {
  row: number;
  end: End;
  left: number;
}

interface Dash {
  row: number;
  from: End;
  gone: number;
}

const SPITS = 2.6;
const DASH = 0.55;

export class Live {
  readonly wires: Wires;
  readonly #effects: Effects;
  readonly #dice: Dice;
  readonly #power: number;
  readonly #at = new Vector3();
  #spits: Spit[] = [];
  #dashes: Dash[] = [];

  constructor(wires: Wires, effects: Effects, dice: Dice, power = 1) {
    this.wires = wires;
    this.#effects = effects;
    this.#dice = dice;
    this.#power = power;
  }

  tear(x: number, z: number, radius: number, tall: number): void {
    for (const [row, at] of this.wires.near(x, z, radius, tall)) {
      const [a, b] = (["a", "b"] as const).map((end) =>
        this.wires.tip(row, end, this.#at).distanceTo(at),
      ) as [number, number];
      this.cut(row, a < b ? "a" : "b", at);
    }
  }

  cut(row: number, end: End, at: Vector3): void {
    if (!this.wires.cut(row, end)) return;
    this.#burst(at, 1);
    this.#spits.push({ row, end, left: SPITS });
    this.#dashes.push({ row, from: end, gone: 0 });
  }

  #burst({ x, y, z }: Vector3, share: number): void {
    const power = this.#power * share;
    const count = Math.ceil(13 * power);
    this.#effects.sparks({ x, y, z, dirY: -0.35, spread: 0.7, speed: 26, count, size: 1.3 });
    this.#effects.flash(x, y, z, 7 * power);
  }

  step(secs: number): void {
    this.wires.step(secs);
    this.#ran(secs);
    this.#spat(secs);
  }

  #ran(secs: number): void {
    this.#dashes = this.#dashes.filter((dash) => (dash.gone += secs / DASH) < 1);
    for (const { row, from, gone } of this.#dashes) {
      const at = this.wires.along(row, from === "a" ? gone : 1 - gone, this.#at);
      const { x, y, z } = at;
      const count = Math.ceil(3 * this.#power);
      this.#effects.sparks({ x, y, z, dirY: -0.4, spread: 0.6, speed: 14, count, size: 1.2 });
      if (gone + secs / DASH >= 1) this.#burst(at, 0.7);
    }
  }

  #spat(secs: number): void {
    this.#spits = this.#spits.filter((spit) => (spit.left -= secs) > 0);
    for (const { row, end } of this.#spits) {
      if (this.#dice.next() > secs * 7) continue;
      const at = this.wires.tip(row, end, this.#at);
      if (at.y < -1) continue;
      const { x, y, z } = at;
      const count = Math.ceil(7 * this.#power);
      this.#effects.sparks({ x, y, z, dirY: 0.3, spread: 0.6, speed: 19, count, size: 1.1 });
      if (this.#dice.next() < 0.4) this.#effects.flash(x, y, z, 6 * this.#power);
    }
  }
}

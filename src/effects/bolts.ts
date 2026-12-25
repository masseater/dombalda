import type { V } from "#/render/index.ts";
import type { Dice } from "./dice.ts";
import { HOT, type Knot, type Ribbons } from "./ribbons.ts";

interface Bolt {
  from: V;
  to: V;
  wide: number;
  age: number;
  secs: number;
  shapes: V[][];
  beat: number;
}

const BEAT = 0.042;
const CORE: V = [14, 15, 15.5];
const HALO: V = [1.5, 2, 2.3];
const STRANDS = 2;

function jagged(from: V, to: V, dice: Dice, rough: number, rounds = 5): V[] {
  let path: V[] = [from, to];
  let sway = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) * rough;
  for (let round = 0; round < rounds; round++) {
    path = path.flatMap((p, i): V[] => {
      const q = path[i + 1];
      if (!q) return [p];
      const [dx, dy, dz] = dice.way();
      const t = dice.roll(0.38, 0.62);
      return [
        p,
        [
          p[0] + (q[0] - p[0]) * t + dx * sway,
          p[1] + (q[1] - p[1]) * t + dy * sway,
          p[2] + (q[2] - p[2]) * t + dz * sway,
        ],
      ];
    });
    sway *= 0.57;
  }
  return path;
}

export class Bolts {
  readonly #dice: Dice;
  readonly #list: Bolt[] = [];

  constructor(dice: Dice) {
    this.#dice = dice;
  }

  add(from: V, to: V, wide: number, secs = 0.2): void {
    this.#list.push({ from, to, wide, age: 0, secs, shapes: [], beat: 0 });
    if (this.#list.length > 24) this.#list.shift();
  }

  step(secs: number): void {
    let kept = 0;
    for (const bolt of this.#list) {
      bolt.age += secs;
      if (bolt.age < bolt.secs) this.#list[kept++] = bolt;
    }
    this.#list.length = kept;
  }

  #forked({ from, to }: Bolt): V[][] {
    const dice = this.#dice;
    const trunk = jagged(from, to, dice, 0.075, 6);
    const twigs = Array.from({ length: 3 + Math.floor(dice.roll(0, 3)) }, () => {
      const at = Math.floor(dice.roll(4, trunk.length - 6));
      const root = trunk[at]!;
      const left = 1 - at / trunk.length;
      const [dx, dy, dz] = dice.way();
      const k = dice.roll(0.25, 0.55) * left;
      const long = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) * k;
      const tip: V = [
        root[0] + (to[0] - from[0]) * k * 0.8 + dx * long * 0.55,
        root[1] + (to[1] - from[1]) * k * 0.8 + dy * long * 0.55,
        root[2] + (to[2] - from[2]) * k * 0.8 + dz * long * 0.55,
      ];
      return jagged(root, tip, dice, 0.11);
    });
    const strands = Array.from({ length: STRANDS }, () => jagged(from, to, dice, 0.05));
    return [trunk, ...strands, ...twigs];
  }

  draw(ribbons: Ribbons): void {
    for (const bolt of this.#list) {
      const beat = Math.floor(bolt.age / BEAT) + 1;
      if (beat !== bolt.beat) {
        bolt.beat = beat;
        bolt.shapes = this.#forked(bolt);
      }
      const flicker = (beat % 2 ? 1 : 0.45) * (1 - bolt.age / bolt.secs) ** 0.6;
      bolt.shapes.forEach((path, n) => {
        const thin = n === 0 ? 1 : n <= STRANDS ? 0.5 : 0.35;
        const knots = (wide: number, tint: V, alpha: number): Knot[] =>
          path.map((at, i) => ({
            at,
            wide: bolt.wide * wide * thin * (n > STRANDS ? 1 - (i / path.length) * 0.8 : 1),
            tint,
            alpha: alpha * flicker,
          }));
        if (n === 0) ribbons.lay(knots(0.55, HALO, 0.3), HOT, 0);
        ribbons.lay(knots(0.1, CORE, 1), HOT, 0);
      });
    }
  }

  clear(): void {
    this.#list.length = 0;
  }
}

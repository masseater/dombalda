import type { Vector3 } from "three/webgpu";
import { air, lin, type Team, type V } from "#/render/index.ts";
import type { Dice } from "./dice.ts";
import type { Glints } from "./glints.ts";
import { kept } from "./near.ts";
import { HOT, SMEAR, type Knot, type Ribbons } from "./ribbons.ts";
import type { Stand } from "./stand.ts";

export interface Sweep {
  at: Vector3;
  wide: number;
  team: Team;
  lamps?: readonly Vector3[];
}

interface Moment {
  at: V;
  lamps: V[];
  age: number;
}

interface Swung {
  moments: Moment[];
  wide: number;
  team: Team;
  own: boolean;
  seed: number;
  fed: boolean;
  over: boolean;
  still: boolean;
}

const LASTS = 0.2;
const HELD = 0.3;
const GAP = 0.35;
const FINER = 3;
const QUICK = 22;
const SHED = 95;
const SOIL = lin(0xaba397);
const TEAL = lin(0x35f0c0);
const RED = lin(0xff2a1a);

const scaled = ([r, g, b]: V, k: number, white = 0): V => [
  r * k + white,
  g * k + white,
  b * k + white,
];
const LIGHTS: Record<Team, { halo: V; core: V }> = {
  friend: { halo: scaled(TEAL, 1.1), core: scaled(TEAL, 3.4, 0.9) },
  foe: { halo: scaled(RED, 2), core: scaled(RED, 6, 1.2) },
};
const OWN = 1.45;

const curve = (a: number, b: number, c: number, d: number, t: number): number =>
  b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

function smoothed(path: readonly V[]): V[] {
  return path.flatMap((from, i): V[] => {
    const to = path[i + 1];
    if (!to) return [from];
    const [was, next] = [path[i - 1] ?? from, path[i + 2] ?? to];
    return Array.from({ length: FINER }, (_, n): V => {
      const t = n / FINER;
      return [
        curve(was[0], from[0], to[0], next[0], t),
        curve(was[1], from[1], to[1], next[1], t),
        curve(was[2], from[2], to[2], next[2], t),
      ];
    });
  });
}

export class Sweeps {
  readonly #swung = new Map<object, Swung[]>();
  readonly #glints: Glints;
  readonly #stand: Stand;
  readonly #dice: Dice;

  constructor(glints: Glints, stand: Stand, dice: Dice) {
    this.#glints = glints;
    this.#stand = stand;
    this.#dice = dice;
  }

  add(owner: object, { at, wide, team, lamps = [at] }: Sweep, secs: number): void {
    const strands = this.#swung.get(owner) ?? [];
    this.#swung.set(owner, strands);
    let swung = strands.at(-1);
    if (!swung || swung.over) {
      const seed = this.#dice.roll();
      const own = this.#stand.owns(at);
      swung = { moments: [], wide, team, own, seed, fed: true, over: false, still: false };
      strands.push(swung);
    }
    swung.fed = true;
    const spot: V = [at.x, at.y, at.z];
    const last = swung.moments.at(-1);
    const gone: V = last
      ? [spot[0] - last.at[0], spot[1] - last.at[1], spot[2] - last.at[2]]
      : [0, 0, 0];
    const far = Math.hypot(...gone);
    swung.still = !!last && far < GAP;
    if (swung.still) return;
    const lit = lamps.map(({ x, y, z }): V => [x, y, z]);
    swung.moments.push({ at: spot, lamps: lit, age: 0 });
    if (far / secs > QUICK) this.#shed(spot, gone, far / secs, wide, secs);
  }

  #shed([x, y, z]: V, [dx, dy, dz]: V, pace: number, wide: number, secs: number): void {
    const dice = this.#dice;
    const k = (Math.min(pace, 90) * 0.42) / Math.hypot(dx, dy, dz);
    for (let n = Math.round(SHED * secs + dice.roll(0, 1)); n > 0; n--) {
      const [ox, oy, oz] = dice.way();
      const back = dice.roll();
      this.#glints.spark({
        at: [
          x - dx * back + ox * wide * 0.8,
          y - dy * back + oy * wide * 0.8,
          z - dz * back + oz * wide * 0.8,
        ],
        way: [dx * k + ox * 7, dy * k + oy * 7, dz * k + oz * 7],
        size: wide * dice.roll(0.03, 0.055),
        secs: dice.roll(0.14, 0.34),
        fall: 24,
        trace: 0.06,
        soot: 0.3,
      });
    }
  }

  step(secs: number): void {
    for (const [owner, strands] of this.#swung) {
      for (const swung of strands) {
        const spent = secs * (swung.fed && swung.still ? HELD : 1);
        for (const each of swung.moments) each.age += spent;
        while (swung.moments[0] && swung.moments[0].age > LASTS) swung.moments.shift();
        if (!swung.moments.length && !swung.fed) strands.splice(strands.indexOf(swung), 1);
        swung.over = !swung.fed;
        swung.fed = false;
      }
      if (!strands.length) this.#swung.delete(owner);
    }
  }

  draw(ribbons: Ribbons, eye: Vector3): void {
    const soil = air.lit(SOIL);
    for (const swung of [...this.#swung.values()].flat()) {
      const { moments, wide, team, own, seed } = swung;
      if (moments.length < 2) continue;
      const last = moments.length - 1;
      const [newest, oldest] = [moments[last]!.age, moments[0]!.age];
      const long = last * FINER;
      const lay = (
        path: V[],
        tint: V,
        thick: number,
        alpha: number,
        style: typeof HOT | typeof SMEAR,
      ) => {
        const knots = smoothed(path).map((at, i): Knot => {
          const run = i / long;
          const age = oldest + (newest - oldest) * run;
          const fresh = Math.max(0, 1 - age / LASTS);
          const near = kept(Math.hypot(at[0] - eye.x, at[1] - eye.y, at[2] - eye.z));
          const tail = Math.min(1, run * 4, 0.3 + (1 - run) * 9);
          return {
            at,
            wide: thick * (0.55 + 0.45 * run),
            tint,
            alpha: alpha * fresh * tail * near,
          };
        });
        ribbons.lay(knots, style, seed);
      };
      lay(
        moments.map(({ at }) => at),
        soil,
        wide,
        1,
        SMEAR,
      );
      const { halo, core } = LIGHTS[team];
      const strong = own ? OWN : 1;
      moments[last]!.lamps.forEach((_, n) => {
        const path = moments.flatMap(({ lamps }) => (lamps[n] ? [lamps[n]] : []));
        lay(path, scaled(halo, strong), 0.12 + wide * 0.045, 0.4, HOT);
        lay(path, scaled(core, strong), 0.05 + wide * 0.017, 1, HOT);
      });
    }
  }

  clear(): void {
    this.#swung.clear();
  }
}

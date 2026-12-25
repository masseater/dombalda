import { clamp, TAU } from "#/math.ts";
import { graded, joined, placed, RESIN, sheet, skin } from "#/mold/index.ts";
import type { Cast } from "#/mold/index.ts";
import type { HeroState } from "#/rules/index.ts";
import { held } from "./prop.ts";
import type { Play, Prop } from "./prop.ts";
import type { Effect, Workshop } from "./repertoire.ts";
import { around, cotton, crest, crowns, spray } from "./sculpts.ts";

const shaved = (from: number, to: number, thick: number, rise: number, droop: number): Cast =>
  spray(17, {
    count: 17,
    from,
    to,
    thick,
    rise,
    droop,
    coat: (at, v) => graded(0xfffef6, at % 5 === 0 ? 0xbcd98a : 0xf1ecd8, v, 1.4),
  });

function shiso(open: number): Cast {
  return around(5, (at, turn) =>
    placed(
      sheet(
        0.03,
        (u, v) => {
          const jag = 1 + (((v * 11 + 0.5) % 1) - 0.5) * 0.24;
          const wide = Math.sin(clamp(v * 1.02, 0, 1) * Math.PI) ** 0.75 * 0.44 * jag;
          const cup = Math.abs(u - 0.5) * 0.3 + Math.sin(v * 9 + u * 7) * 0.02;
          return [0.1 + v * 0.98 * open, 0.05 + cup + v * (1 - open) * 0.6, (u - 0.5) * 2 * wide];
        },
        (u, v) => {
          const rib = Math.abs(u - 0.5) < 0.05 || Math.sin(v * 34 - Math.abs(u - 0.5) * 22) > 0.82;
          return graded(0x2c6f31, 0x7fb44c, rib ? 0.9 : 0.12, 0.9);
        },
        10,
        22,
      ),
      { turn: [0, turn + (at % 2) * 0.12, 0] },
    ),
  );
}

function bulge(phase: number): Cast {
  const back = (way: 1 | -1) =>
    crest(
      (v) => ({
        x: 1.15 - v * 2.9,
        z: way * (0.28 + v * 1.25),
        ox: 0.35,
        oz: way * 0.94,
      }),
      {
        high: 0.55 + phase * 0.12,
        deep: 0.36,
        claws: 3,
        ends: (v) => Math.sin(clamp(v, 0, 1) * Math.PI) ** 0.6 * (1.1 - v * 0.6),
      },
      20,
    );
  const hump = skin({
    across: 26,
    along: 12,
    loop: true,
    shape: (u, v) => {
      const a = -u * TAU;
      const r = 1 - v;
      const high = (1 - r * r) ** 1.4 * (0.62 + phase * 0.08);
      return [Math.cos(a) * r * 1.25 + 0.1, high - 0.03, Math.sin(a) * r * 0.86];
    },
    coat: () => RESIN,
  });
  return joined([hump, back(1), back(-1)]);
}

export class Strikes {
  readonly #crowns: Prop;
  readonly #surges: Prop;
  readonly #tsuma: Prop;
  readonly #leaves: Prop;
  readonly #bulge: Prop;
  readonly #steam: Prop;
  readonly crown: Effect;
  readonly light: Effect;
  readonly heavy: Effect;
  readonly relief: Effect;

  constructor({ prop }: Workshop) {
    this.#crowns = prop(26, 13, crowns(7));
    this.#surges = prop(8, 13, crowns(11, 17));
    this.#tsuma = prop(16, 15, [
      () => shaved(0.05, 0.62, 0.085, 0.42, 0),
      () => shaved(0.2, 1, 0.07, 0.4, 0.05),
      () => shaved(0.55, 1.18, 0.05, 0.3, 0.3),
    ]);
    this.#leaves = prop(10, 13, [() => shiso(0.6), () => shiso(1), () => shiso(1.05)]);
    this.#bulge = prop(6, 6, [() => bulge(0), () => bulge(1)]);
    this.#steam = prop(6, 9, [
      () =>
        around(6, (at, turn) =>
          placed(cotton(0.32, at), { at: [Math.cos(turn) * 0.5, 0.1, Math.sin(turn) * 0.5] }),
        ),
      () =>
        around(8, (at, turn) =>
          placed(cotton(0.3, at + 9), {
            at: [Math.cos(turn) * 0.86, 0.3 + (at % 2) * 0.2, Math.sin(turn) * 0.86],
          }),
        ),
      () =>
        around(8, (at, turn) =>
          placed(cotton(0.22, at + 9), {
            at: [Math.cos(turn) * 1.06, 0.7 + (at % 2) * 0.24, Math.sin(turn) * 1.06],
          }),
        ),
    ]);
    this.crown = {
      secs: this.#crowns.secs,
      draw: (play) => {
        const { size, seed: turn } = play;
        if (size < 3) this.#crowns.put(play, { high: size * 0.55 + 0.63, turn });
        else this.#surges.put(play, { high: size * 0.8 + 0.5, turn });
      },
    };
    this.light = {
      secs: this.#tsuma.secs,
      draw: (play) => {
        this.#tsuma.put(play, { y: 1.5, turn: play.seed });
      },
    };
    this.heavy = {
      secs: this.#tsuma.secs + 0.03,
      draw: (play) => {
        this.#leaves.put(play, { y: 1.1, size: play.size * 0.92, turn: play.seed });
        this.#tsuma.put(play, { y: 1.5, turn: play.seed });
      },
    };
    this.relief = {
      secs: this.#steam.secs,
      draw: (play) => {
        this.#steam.put(play, { y: play.age * 3 });
      },
    };
  }

  swim(hero: HeroState, play: Play): void {
    this.#bulge.put(play, {
      size: 1.35,
      age: held(play.age, 6) + hero.id * 0.1,
      loop: true,
    });
  }
}

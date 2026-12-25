import { clamp, mix, TAU } from "#/math.ts";
import { kitOf } from "#/heroes/index.ts";
import { block, graded, joined, kneaded, mottle, placed, plain } from "#/mold/index.ts";
import type { Cast, Point } from "#/mold/index.ts";
import { diceOf } from "#/rules/index.ts";
import { held } from "./prop.ts";
import { pulsed, shifted } from "./repertoire.ts";
import type { Effect, Repertoire, Workshop } from "./repertoire.ts";
import { arc, around, crest, flake, leading, line } from "./sculpts.ts";
import type { Recipe } from "./sculpts.ts";

function flurry(from: number, to: number, count: number, high: number, far: number): Cast {
  const dice = diceOf(count + 3);
  const [low, wide] = [Math.min(from, to), Math.abs(to - from)];
  return joined(
    Array.from({ length: count }, (_, at) => {
      const turn = low + ((at + dice.next()) / count) * wide;
      const r = far * dice.between(0.6, 1);
      return placed(flake(at), {
        at: [Math.cos(turn) * r, high * dice.between(0.3, 1), Math.sin(turn) * r],
        size: dice.between(0.34, 0.56),
        turn: [dice.between(-0.7, 0.7), -turn + Math.PI / 2 + dice.between(-0.5, 0.5), 0],
      });
    }),
  );
}

function flap(wide: number, way: 1 | -1): Recipe[] {
  const [from, to] = [-wide * way, wide * way];
  const lip = (a: number, b: number, high: number) =>
    crest(arc(a, b, 0.8), { high, deep: 0.13, curl: 0.5, claws: 0, ends: leading }, 30);
  return [
    () => joined([flurry(from, from * 0.2, 6, 0.4, 0.84), lip(from, from * 0.2, 0.2)]),
    () => joined([flurry(from, to, 15, 0.6, 0.94), lip(from, to, 0.34)]),
    () => joined([flurry(from * 0.3, to, 12, 0.7, 1), lip(from * 0.2, to, 0.22)]),
    () => flurry(0, to, 7, 0.4, 1),
  ];
}

function chunk(at: Point, size: number, seed: number, turn = seed): Cast {
  return placed(
    kneaded(
      block(
        [1, 0.86, 0.92],
        0.22,
        ([x, y, z]) => graded(0xe6d8bd, 0xfffdf6, mottle(x * 2 + seed, y * 2, z * 2) + 0.35, 0.9),
        5,
      ),
      ([x, y, z], [nx, ny, nz]) => {
        const off = (mottle(x * 1.6 + seed, y * 1.6, z * 1.6) - 0.5) * 0.7;
        return [x + nx * off, y + ny * off, z + nz * off];
      },
    ),
    { at, size, turn: [Math.sin(seed * 3) * 0.6, turn, Math.cos(seed * 5) * 0.6] },
  );
}

function ice(at: Point, size: number, seed: number): Cast {
  return placed(
    block(
      [1, 1, 1],
      0.16,
      ([x, y, z]) => {
        const rim = Math.max(
          Math.min(Math.abs(x), Math.abs(y)),
          Math.min(Math.abs(y), Math.abs(z)),
          Math.min(Math.abs(x), Math.abs(z)),
        );
        return graded(0xbfdcd8, 0xffffff, clamp((rim - 0.55) * 2.4, 0, 1), 2.5);
      },
      5,
    ),
    { at, size, turn: [Math.sin(seed * 2.1) * 0.6, seed * 1.3, Math.cos(seed * 1.7) * 0.6] },
  );
}

function frost(outer: number, high: number, sunk = 0): Cast {
  return joined([
    around(15, (at, turn) => {
      const r = outer * (at % 2 ? 0.95 : 0.88);
      const size = 0.075 + (at % 3) * 0.018;
      return ice(
        [Math.cos(turn) * r, high * (0.5 + (at % 3) * 0.3) - sunk, Math.sin(turn) * r],
        size,
        at,
      );
    }),
    around(8, (at, turn) =>
      ice(
        [
          Math.cos(turn + 0.3) * outer * 0.52,
          high * (0.4 + (at % 2) * 0.4) - sunk,
          Math.sin(turn + 0.3) * outer * 0.52,
        ],
        0.055 + (at % 2) * 0.02,
        at + 20,
      ),
    ),
  ]);
}

function wedge(long: number, wide: number, share: number, high: number): Cast {
  const side = (way: 1 | -1) =>
    crest(
      line([0.4, way * 0.35], [long * share, way * (0.35 + (wide - 0.35) * share)], way),
      { high, deep: 0.85, claws: Math.round(9 * share), ends: leading },
      Math.round(16 + share * 26),
    );
  return joined([side(1), side(-1)]);
}

function orbit(count: number, r: number, size: number, seed: number): Cast {
  const dice = diceOf(seed);
  return around(count, (at, turn) => {
    const far = r * dice.between(0.93, 1);
    return chunk(
      [Math.cos(turn) * far, size * dice.between(0.3, 0.8), Math.sin(turn) * far],
      size * dice.between(0.62, 1),
      at + seed,
    );
  });
}

function toppings(): Cast {
  const dice = diceOf(61);
  return joined([
    ...Array.from({ length: 16 }, (_, at) => {
      const turn = at * 2.4;
      const r = mix(0.3, 0.84, Math.sqrt(dice.next()));
      return placed(flake(at), {
        at: [Math.cos(turn) * r, 0.05 + dice.next() * 0.05, Math.sin(turn) * r],
        size: dice.between(0.14, 0.22),
        turn: [0, dice.next() * TAU, dice.between(-0.3, 0.3)],
      });
    }),
    ...Array.from({ length: 14 }, (_, at) => {
      const turn = at * 2.4 + 1;
      const r = mix(0.25, 0.86, Math.sqrt(dice.next()));
      return placed(
        block([1, 0.5, 1], 0.4, () => plain(at % 3 ? 0x5aa33c : 0xb9d67c, 1.2), 4),
        { at: [Math.cos(turn) * r, 0.04, Math.sin(turn) * r], size: 0.024, turn: [0.3, at, 0.2] },
      );
    }),
  ]);
}

export function tofu({ prop, fling, splash, jolt }: Workshop): Repertoire {
  const { attack, b } = kitOf("tofu");
  const [edge, shove] = attack;
  const slap = (way: 1 | -1): Effect => {
    const poses = prop(6, 15, flap(edge!.area!.wide, way));
    return {
      secs: poses.secs,
      draw: (play) => {
        poses.put(play);
      },
    };
  };
  const { size: far, wide } = shove!.area!;
  const slab = prop(
    6,
    14,
    [
      [0.42, 1.3],
      [0.7, 2.1],
      [0.92, 1.7],
      [0.97, 0.7],
    ].map(
      ([at, high]) =>
        () =>
          crest(
            line([far * at! - 0.35, -wide], [far * at! - 0.35, wide]),
            {
              high: high!,
              deep: 0.62,
              claws: 5,
              ends: (v) => clamp(Math.min(v, 1 - v) * 12, 0, 1) ** 0.5,
            },
            34,
          ),
    ),
  );
  const chill = prop(4, 13, [
    () => frost(0.42, 0.06),
    () => frost(0.78, 0.16),
    () => frost(1, 0.22),
    () => frost(1, 0.13),
    () => frost(1, 0.06),
    () => frost(1, 0.02, 0.05),
  ]);
  const charge = b.area!;
  const wake = prop(4, 14, [
    () => wedge(charge.size, charge.wide, 0.34, 1.3),
    () => wedge(charge.size, charge.wide, 0.7, 2.1),
    () => wedge(charge.size, charge.wide, 1, 2.5),
    () => wedge(charge.size, charge.wide, 1, 1.5),
    () => wedge(charge.size, charge.wide, 1, 0.6),
  ]);
  const outer = prop(4, 1, [() => orbit(22, 0.98, 0.1, 5)]);
  const inner = prop(4, 1, [() => orbit(11, 0.62, 0.075, 40)]);
  const garnish = prop(4, 1, [() => toppings()]);
  return {
    struck: {
      attack: [
        slap(1),
        {
          secs: slab.secs,
          start: (play) => {
            fling("curd", 6, {
              ...shifted(play, 2.4),
              y: 1,
              wide: 0.5,
              out: [3, 7],
              up: [4, 7],
              size: [0.16, 0.34],
              rest: 0.5,
            });
          },
          draw: (play) => {
            slab.put(play, { size: 1 });
          },
        },
      ],
      a: [
        {
          secs: chill.secs,
          start: (play) => {
            jolt(play.x, play.z, 0.4);
          },
          draw: (play) => {
            chill.put(play);
          },
        },
      ],
      b: [
        {
          secs: wake.secs,
          draw: (play) => {
            wake.put(play, { size: 1 });
          },
        },
      ],
    },
    zones: {
      kado: {
        burst: {
          secs: 0,
          start: (play) => {
            const end = shifted(play, charge.size * 0.94);
            splash(end, 2, 8);
            jolt(end.x, end.z, 0.8);
            fling("curd", 12, {
              ...end,
              y: 1.2,
              out: [3, 8],
              up: [5, 9],
              size: [0.18, 0.44],
              rest: 0.9,
            });
          },
        },
      },
      kuzushi: {
        rise: {
          secs: 0,
          start: (play) => {
            splash(play, 2.4, 10);
            jolt(play.x, play.z, 0.6);
            fling("curd", 22, {
              ...play,
              y: 1.5,
              out: [4, 11],
              up: [5, 10],
              size: [0.2, 0.5],
              rest: 0.6,
            });
          },
        },
        lie: (play) => {
          const grown = clamp(play.age * 3.4, 0.2, 1) * clamp(play.left * 5, 0, 1);
          const hop = Math.abs(Math.sin(held(play.age, 13) * TAU)) * 0.9;
          const size = play.size * grown;
          const turn = held(play.age, 12);
          outer.put(play, { age: 0, size, turn: turn * 1.7, y: hop * 0.7 });
          inner.put(play, { age: 0, size, turn: -turn * 2.6, y: (0.9 - hop) * 0.8 });
          garnish.put(play, { age: 0, size, turn: turn * 1.1, y: 0.1 + hop * 0.2 });
          if (pulsed(play, 0.25))
            fling("flake", 2, {
              ...play,
              y: 2.6,
              out: [1, 5],
              up: [2, 5],
              size: [0.4, 0.7],
              rest: 0.4,
            });
        },
      },
    },
  };
}

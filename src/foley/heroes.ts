import type { HeroId } from "#/rules/index.ts";
import type { Dish } from "./brew.ts";
import { air, band, boom, cut, dish, gust, knock, louder, spit, wet } from "./parts.ts";

interface Voice {
  swings: readonly Dish[];
  hurts: readonly [Dish, Dish];
  a: Dish;
  b: Dish;
  ult: Dish;
}

const claws = (at: number, pitch: number, db = 0, late = 0) =>
  cut("tongs", at, 0.09, { pitch, db, late, out: 0.05, over: 300 });

const scuttle = [0.28, 0.34, 0.45, 0.52, 0.64, 1.06, 1.3, 1.9] as const;

export const HEROES: Record<HeroId, Voice> = {
  ebi: {
    swings: [
      dish(air(0, 5, 0), cut("shells", 0.27, 0.09, { db: -5, late: 0.03, out: 0.05 })),
      dish(air(1, 7, 0), cut("shells", 0.11, 0.09, { db: -5, late: 0.03, out: 0.05 })),
      dish(
        gust(0, 0),
        cut("elastic", 3.69, 0.12, { pitch: 5, db: -5, late: 0.04, out: 0.06 }),
        cut("shells", 0.27, 0.16, { pitch: -3, db: -4, late: 0.05, out: 0.08 }),
      ),
    ],
    hurts: [
      dish(
        cut("shells", 0.275, 0.2, { out: 0.1, over: 1400 }),
        cut("eggshell", 1.03, 0.16, { pitch: 4, db: -2, out: 0.08, over: 1800 }),
        knock(9, -12),
      ),
      dish(
        cut("eggshell", 1.095, 0.2, { pitch: 2, out: 0.1, over: 1400 }),
        cut("shells", 0.115, 0.16, { pitch: 3, db: -2, out: 0.08, over: 1800 }),
        knock(11, -12),
      ),
    ],
    a: louder(
      dish(
        cut("elastic", 3.69, 0.3, { pitch: 7, bend: -7, db: -1, out: 0.15 }),
        cut("nutshell", 1.335, 0.08, { pitch: -4, out: 0.05 }),
        gust(3, -3, 0.03),
        wet(-7, 0.05, 2),
      ),
      1,
    ),
    b: dish(
      cut("whistleUp", 0.55, 0.34, { pitch: 9, db: -6, into: 0.04, out: 0.08 }),
      air(3, 2, -2, 0, 0.2),
      cut("shells", 0.27, 0.14, { db: -3, out: 0.07 }),
      cut("thump", 0.215, 0.24, { pitch: 3, late: 0.42, out: 0.12 }),
      wet(-4, 0.42, 0, 0.4),
    ),
    ult: louder(
      dish(
        ...Array.from({ length: 17 }, (_, turn) =>
          band(0.2, [{ by: "bassDrum", shift: turn % 2 === 0 ? 5 : 8, force: 0.8 }], {
            late: turn * 0.15,
            db: turn % 2 === 0 ? -3 : -6,
            out: 0.1,
          }),
        ),
        ...Array.from({ length: 9 }, (_, turn) =>
          cut("shells", turn % 2 === 0 ? 0.27 : 0.115, 0.12, {
            pitch: turn * 0.4,
            late: turn * 0.3 + 0.02,
            db: -4,
            out: 0.06,
          }),
        ),
        cut("sear", 0.03, 2.7, { db: -12, into: 0.3, out: 0.8, over: 1800 }),
        cut("nutshell", 1.335, 0.07, { pitch: -6, out: 0.05 }),
      ),
      1,
    ),
  },
  negi: {
    swings: [
      dish(cut("chop", 0.045, 0.1, { out: 0.05, over: 120 }), air(2, 9, -4, 0.01)),
      dish(cut("chop", 0.045, 0.1, { pitch: 1.5, out: 0.05, over: 120 }), air(6, 10, -4, 0.01)),
    ],
    hurts: [
      dish(
        cut("celery", 0.215, 0.11, {
          pitch: -4,
          out: 0.07,
          over: 260,
          under: 6500,
          lift: [900, 7],
        }),
        cut("carrot", 0.165, 0.07, { pitch: -7, db: -4, out: 0.04, under: 7000 }),
        cut("noodles", 1.655, 0.14, { pitch: -4, db: -5, late: 0.03, out: 0.07, under: 8000 }),
      ),
      dish(
        cut("carrot", 0.165, 0.09, {
          pitch: -6,
          out: 0.05,
          over: 260,
          under: 6500,
          lift: [1100, 7],
        }),
        cut("celery", 0.215, 0.1, { pitch: -2, db: -3, out: 0.06, under: 7000 }),
        cut("noodles", 1.725, 0.14, { pitch: -3, db: -5, late: 0.03, out: 0.07, under: 8000 }),
      ),
    ],
    a: louder(
      dish(
        cut("plop", 0.06, 0.12, { pitch: -5, bend: 8, db: 2, out: 0.06 }),
        gust(6, 0, 0.01),
        cut("carrot", 0.165, 0.08, { pitch: 2, db: -2, out: 0.05 }),
        wet(-5, 0.06, 3, 0.5),
      ),
      1,
    ),
    b: dish(
      cut("tape", 0.555, 0.2, { pitch: 4, out: 0.08, over: 700 }),
      cut("celery", 0.215, 0.14, { pitch: 5, db: -4, out: 0.08, over: 500 }),
      air(3, 4, -3, 0.04, 0.2),
    ),
    ult: dish(
      ...Array.from({ length: 7 }, (_, turn) =>
        cut("chop", 0.045, 0.09, {
          pitch: (turn % 2) * 1.5 + 1,
          late: turn * 0.066,
          db: -2 + turn * 0.4,
          out: 0.05,
        }),
      ),
      cut("noodles", 1.44, 0.62, {
        pitch: 3,
        db: -2,
        late: 0.5,
        into: 0.05,
        out: 0.2,
        over: 1200,
      }),
      ...Array.from({ length: 9 }, (_, turn) =>
        cut("noodles", 1.55 + (turn % 3) * 0.08, 0.3, {
          pitch: 2 + ((turn * 5) % 7),
          db: -6 - turn * 0.5,
          late: 0.95 + turn * 0.33,
          into: 0.03,
          out: 0.15,
          over: 1500,
        }),
      ),
      gust(2, -5, 0.42),
    ),
  },
  tofu: {
    swings: [
      dish(cut("jelly", 0.065, 0.055, { pitch: -5, out: 0.02 }), air(4, -3, -5)),
      dish(
        cut("jelly", 0.065, 0.125, { pitch: -9, out: 0.03 }),
        gust(-4, -3),
        cut("stone", 0.97, 0.12, { pitch: -5, db: -6, late: 0.02, out: 0.08 }),
      ),
    ],
    hurts: [
      dish(
        cut("splat", 0, 0.13, { pitch: -3, db: -2, out: 0.08, under: 4200 }),
        cut("jelly", 0.125, 0.06, { pitch: -9, bend: -10, out: 0.03 }),
        cut("jelly", 0.125, 0.06, { pitch: -12, bend: 6, db: -5, late: 0.085, out: 0.03 }),
      ),
      dish(
        cut("mud", 0, 0.12, { db: -2, out: 0.08, under: 4200 }),
        cut("jelly", 0.065, 0.05, { pitch: -11, bend: -8, out: 0.03 }),
        cut("jelly", 0.065, 0.05, { pitch: -14, bend: 6, db: -5, late: 0.08, out: 0.03 }),
      ),
    ],
    a: louder(
      dish(
        band(
          0.9,
          [
            { by: "triangle", force: 0.9 },
            { by: "glock", note: "A6", at: 0.02, force: 0.6 },
            { by: "glock", note: "D6", at: 0.1, force: 0.6 },
            { by: "glock", note: "A5", at: 0.18, force: 0.6 },
          ],
          { db: -4, out: 0.5 },
        ),
        cut("pour", 0.6, 0.6, { pitch: 4, db: -4, into: 0.03, out: 0.4, over: 900 }),
        wet(0, 0, 4, 0.5),
        cut("breath", 0.45, 0.35, { pitch: 5, db: -4, into: 0.03, out: 0.2 }),
      ),
      1,
    ),
    b: dish(
      gust(-6, 0),
      cut("jelly", 0.065, 0.125, { pitch: -7, db: -2, out: 0.03 }),
      air(5, 0, -4, 0.05, 0.2),
    ),
    ult: dish(
      cut("slug", 0.1, 0.9, { pitch: -4, out: 0.4, under: 6000 }),
      cut("jelly", 0.065, 0.125, { pitch: -12, db: -2, out: 0.04 }),
      cut("jelly", 0.065, 0.125, { pitch: -7, db: -5, late: 0.22, out: 0.04 }),
      cut("jelly", 0.065, 0.125, { pitch: -3, db: -8, late: 0.42, out: 0.04 }),
      band(
        1.9,
        [
          { by: "chimes", note: "D5", at: 0.1, force: 0.6 },
          { by: "chimes", note: "F#5", at: 0.28, force: 0.6 },
          { by: "chimes", note: "A5", at: 0.46, force: 0.6 },
          { by: "chimes", note: "D6", at: 0.64, force: 0.6 },
        ],
        { db: -4, out: 0.9 },
      ),
    ),
  },
  gyu: {
    swings: [
      dish(
        cut("stick", 0.07, 0.14, { pitch: 7, db: -3, into: 0.01, out: 0.06, over: 300 }),
        cut("whip", 2.09, 0.09, { late: 0.03, out: 0.05, over: 400 }),
      ),
      dish(air(6, 6, -3), cut("whip", 0.97, 0.08, { pitch: 2, late: 0.03, out: 0.05, over: 400 })),
      dish(cut("tear", 2.19, 0.09, { pitch: 7, into: 0.006, out: 0.06, over: 900 }), gust(7, -1)),
    ],
    hurts: [
      dish(
        cut("meat", 0, 0.16, { out: 0.1, over: 200, lift: [900, 5] }),
        cut("towel", 25.72, 0.28, { pitch: 3, db: 0, out: 0.2, over: 300, lift: [2200, 5] }),
      ),
      dish(
        cut("flesh", 0.03, 0.2, { pitch: 4, out: 0.12, over: 200, lift: [1000, 5] }),
        cut("towel", 25.72, 0.26, { pitch: 6, db: 0, out: 0.18, over: 300, lift: [2600, 5] }),
      ),
    ],
    a: dish(
      cut("swish", 0.03, 0.3, { pitch: 1, out: 0.16, over: 300 }),
      cut("tear", 2.03, 0.12, { pitch: 8, db: -3, late: 0.02, out: 0.06, over: 1200 }),
      gust(5, -3),
      cut("swish", 0.1, 0.3, { pitch: 5, db: -3, late: 0.13, out: 0.2, over: 500 }),
    ),
    b: dish(
      cut("quilt", 4.55, 0.2, { pitch: 7, db: -1, out: 0.1, over: 150 }),
      air(7, 3, -1, 0, 0.2),
      cut("whip", 2.09, 0.09, { pitch: 3, db: -1, out: 0.05, over: 500 }),
      cut("whip", 0.97, 0.08, { pitch: 6, db: -4, late: 0.08, out: 0.05, over: 500 }),
    ),
    ult: louder(
      dish(
        gust(3, -2),
        ...[0.24, 0.42, 0.6, 0.76, 0.9, 1.02].flatMap((late, turn) => [
          cut("tear", turn % 2 === 0 ? 2.19 : 1.15, 0.09, {
            pitch: 7 + (turn % 3) * 1.5,
            db: -1,
            late,
            into: 0.004,
            out: 0.06,
            over: 900,
          }),
          air(turn, 8, -5, late),
        ]),
        cut("meat", 0.0, 0.16, { db: 2, late: 1.15, out: 0.1 }),
        cut("towel", 25.72, 0.3, { late: 1.15, out: 0.2 }),
        boom(-3, 1.15),
        wet(-3, 1.17),
      ),
      2,
    ),
  },
  mochi: {
    swings: [
      dish(
        cut("mud", 0.0, 0.11, { pitch: -5, out: 0.06, under: 4200 }),
        band(0.14, [{ by: "clap", shift: -8, force: 0.8 }], { db: -2, out: 0.06 }),
        air(4, -6, -8),
      ),
      dish(
        cut("bamboo", 0.1, 0.22, { pitch: -9, late: 0.01, out: 0.12 }),
        cut("thump", 0.215, 0.26, { pitch: 0, db: 1, late: 0.01, out: 0.14 }),
        cut("mud", 0.0, 0.14, { pitch: -4, db: -2, late: 0.02, out: 0.08 }),
      ),
    ],
    hurts: [
      dish(
        cut("slug", 0.235, 0.13, { pitch: -5, out: 0.07, under: 4600 }),
        cut("squeeze", 0.12, 0.2, { bend: 7, db: -5, late: 0.03, into: 0.02, out: 0.08 }),
        knock(-4, -5),
      ),
      dish(
        cut("mud", 0.0, 0.13, { pitch: -7, out: 0.07, under: 4600 }),
        cut("squeeze", 0.42, 0.2, {
          pitch: 2,
          bend: -7,
          db: -5,
          late: 0.03,
          into: 0.02,
          out: 0.08,
        }),
        knock(-5, -5),
      ),
    ],
    a: louder(
      dish(
        cut("stretch", 0.62, 0.5, { pitch: -3, bend: 17, into: 0.03, out: 0.1 }),
        cut("elastic", 3.69, 0.5, { pitch: -7, bend: 12, db: -2, out: 0.2 }),
        cut("mud", 0.0, 0.1, { pitch: -4, db: -2, out: 0.06 }),
      ),
      1,
    ),
    b: dish(
      cut("goo", 0.0, 0.42, { pitch: -4, late: 0.12, out: 0.2 }),
      cut("tape", 1.28, 0.24, {
        pitch: -7,
        db: -5,
        late: 0.3,
        into: 0.03,
        out: 0.1,
        under: 4000,
      }),
      air(1, -4, -6),
    ),
    ult: louder(
      dish(
        cut("stretch", 0.2, 1.44, { pitch: -10, bend: 26, db: -1, into: 0.2, out: 0.03 }),
        cut("squeeze", 0.02, 0.72, { pitch: -5, bend: 9, db: -8, into: 0.1, out: 0.1 }),
        cut("squeeze", 0.02, 0.72, { pitch: 3, bend: 9, db: -5, late: 0.7, into: 0.06, out: 0.03 }),
        cut("smoke", 0.0, 0.42, { pitch: -4, db: 5, late: 1.46, out: 0.25 }),
        cut("plop", 0.06, 0.12, { pitch: -12, db: 3, late: 1.46, out: 0.06 }),
        cut("goo", 0.0, 0.45, { pitch: -6, late: 1.48, out: 0.25 }),
        boom(4, 1.46, 0.9),
      ),
      3,
      1,
    ),
  },
  hamaguri: {
    swings: [
      dish(
        spit(10, 0),
        cut("salt", 9.08, 0.16, { db: -5, late: 0.02, into: 0.01, out: 0.1, over: 2500 }),
        cut("seashell", 1.455, 0.06, { pitch: 2, db: -8, out: 0.04 }),
      ),
      dish(
        cut("breath", 2.3, 0.12, { pitch: 12, into: 0.006, out: 0.07, over: 900 }),
        cut("salt", 8.1, 0.16, { pitch: 1, db: -5, late: 0.02, into: 0.01, out: 0.1, over: 2500 }),
        cut("seashell", 3.255, 0.06, { pitch: 4, db: -8, out: 0.04 }),
      ),
    ],
    hurts: [
      dish(
        cut("seashell", 1.455, 0.12, { pitch: -2, out: 0.07, over: 900 }),
        cut("ceramic", 0.02, 0.1, { pitch: -4, db: -2, out: 0.06, over: 900 }),
        cut("saucer", 0.012, 0.3, { pitch: 12, db: -1, out: 0.22, over: 1200 }),
      ),
      dish(
        cut("seashell", 3.255, 0.12, { pitch: 0, out: 0.07, over: 900 }),
        cut("ceramic", 0.02, 0.1, { pitch: -2, db: -2, out: 0.06, over: 900 }),
        cut("saucer", 0.012, 0.3, { pitch: 14, db: -1, out: 0.22, over: 1200 }),
      ),
    ],
    a: dish(
      cut("breath", 4.5, 0.4, { pitch: 7, bend: 6, db: -2, into: 0.02, out: 0.1, over: 400 }),
      cut("pour", 0.7, 0.4, { pitch: 6, db: -4, into: 0.05, out: 0.1, over: 1200 }),
      wet(1, 0.4, -2, 0.55),
      cut("stone", 0.97, 0.2, { pitch: -4, late: 0.4, out: 0.14 }),
      band(
        0.8,
        [
          { by: "chimes", note: "A5", force: 0.6 },
          { by: "chimes", note: "D6", at: 0.12, force: 0.6 },
        ],
        { late: 0.42, db: -7, out: 0.5 },
      ),
    ),
    b: louder(
      dish(
        band(0.3, [{ by: "clapper", shift: -9, force: 1 }], { out: 0.15 }),
        cut("seashell", 1.455, 0.14, { pitch: -10, out: 0.08 }),
        cut("ceramic", 0.02, 0.12, { pitch: -14, db: -2, late: 0.012, out: 0.08 }),
        band(0.7, [{ by: "bowl", note: "A6+D7", at: 0.07, force: 0.6 }], { db: -7, out: 0.4 }),
      ),
      1,
    ),
    ult: louder(
      dish(
        band(0.28, [{ by: "ratchet", shift: -9, force: 0.7 }], { db: -6, out: 0.08 }),
        cut("surge", 0.1, 1.3, { pitch: -2, late: 0.14, into: 0.04, out: 0.7 }),
        cut("boil", 1.0, 2.4, { pitch: -3, db: -5, late: 0.5, into: 0.4, out: 1.2 }),
        boom(-3, 0.14),
        band(
          2.4,
          [
            { by: "tubular", note: "D4", at: 0.02, force: 0.5 },
            { by: "chimes", note: "A5", at: 0.1, force: 0.7 },
            { by: "chimes", note: "D6", at: 0.26, force: 0.7 },
            { by: "chimes", note: "F#6", at: 0.42, force: 0.7 },
          ],
          { late: 0.14, db: -4, out: 1.3 },
        ),
      ),
      1,
    ),
  },
  shiitake: {
    swings: [
      dish(
        cut("plop", 1.93, 0.06, { pitch: -3, out: 0.03 }),
        cut("puff", 0.095, 0.15, { pitch: 4, db: -5, late: 0.01, out: 0.09 }),
      ),
      dish(
        cut("plop", 4.22, 0.06, { pitch: -1, out: 0.03 }),
        cut("puff", 0.095, 0.15, { pitch: 6, db: -5, late: 0.01, out: 0.09 }),
      ),
    ],
    hurts: [
      dish(
        cut("parasol", 0.79, 0.15, { pitch: 6, out: 0.08 }),
        cut("puff", 0.095, 0.12, { pitch: 0, db: -6, out: 0.07 }),
      ),
      dish(
        cut("umbrella", 0.655, 0.15, { pitch: 4, out: 0.08 }),
        cut("puff", 0.095, 0.12, { pitch: 2, db: -6, out: 0.07 }),
      ),
    ],
    a: dish(
      cut("plop", 0.06, 0.1, { pitch: -4, db: -3, out: 0.04 }),
      air(0, 3, -7, 0, 0.2),
      cut("smoke", 0.0, 0.42, { pitch: 0, db: 2, late: 0.5, out: 0.24 }),
      cut("puff", 0.09, 0.6, { pitch: -4, db: -1, late: 0.5, out: 0.35 }),
    ),
    b: louder(
      dish(
        cut("umbrella", 0.3, 0.72, { pitch: 0, into: 0.03, out: 0.15 }),
        cut("parasol", 0.79, 0.25, { pitch: -3, db: 1, late: 0.355, out: 0.15 }),
      ),
      1,
    ),
    ult: louder(
      dish(
        cut("smoke", 0.0, 0.45, { pitch: -6, db: 3, out: 0.28 }),
        cut("puff", 0.09, 0.68, { pitch: -8, into: 0.01, out: 0.4 }),
        boom(0),
        band(
          2.1,
          [
            { by: "conch", note: "D4", at: 0.05, force: 0.8, secs: 0.9 },
            { by: "chimes", note: "F#5", at: 0.08, force: 0.7 },
            { by: "chimes", note: "A5", at: 0.17, force: 0.7 },
            { by: "chimes", note: "B5", at: 0.26, force: 0.7 },
            { by: "chimes", note: "D6", at: 0.35, force: 0.8 },
            { by: "glock", note: "F#6", at: 0.44, force: 0.6 },
            { by: "glock", note: "A6", at: 0.53, force: 0.6 },
          ],
          { out: 1 },
        ),
      ),
      2,
    ),
  },
  kani: {
    swings: [
      dish(claws(0.4, -3), air(3, -1, -7)),
      dish(claws(0.81, 0), air(5, 1, -7)),
      dish(
        claws(1.99, -7),
        claws(3.34, -5, 0, 0.05),
        gust(-5, -4),
        cut("nutshell", 1.335, 0.07, { pitch: -9, db: -1, late: 0.05, out: 0.04 }),
      ),
    ],
    hurts: [
      dish(
        cut("nutshell", 1.335, 0.09, { pitch: -10, out: 0.05, under: 4500 }),
        cut("bamboo", 0.1, 0.16, { pitch: -13, out: 0.09, under: 4500 }),
        claws(2.37, -11, -4),
      ),
      dish(
        cut("nutshell", 1.065, 0.09, { pitch: -8, out: 0.05, under: 4500 }),
        cut("bamboo", 0.1, 0.16, { pitch: -11, out: 0.09, under: 4500 }),
        claws(3.34, -12, -4),
      ),
    ],
    a: louder(
      dish(
        claws(1.99, -6, 0),
        claws(3.34, -8, 2, 0.06),
        cut("nutshell", 1.335, 0.08, { pitch: -10, late: 0.06, out: 0.05 }),
        band(0.2, [{ by: "ratchet", shift: -5, force: 0.8 }], { late: 0.1, db: -5, out: 0.06 }),
        cut("sear", 0.03, 0.5, { db: -5, late: 0.2, into: 0.02, out: 0.3, over: 1500 }),
        wet(-5, 0.2, -2),
      ),
      1,
    ),
    b: dish(
      ...scuttle.map((at, turn) =>
        cut("crab", at - 0.005, 0.05, {
          pitch: (turn % 3) - 2,
          db: turn % 2 === 0 ? 0 : -3,
          late: turn * 0.042,
          out: 0.03,
          lift: [1800, 4],
        }),
      ),
      air(1, 4, -6, 0, 0.2),
    ),
    ult: louder(
      dish(
        cut("whistleUp", 0.4, 0.42, { pitch: 3, db: -8, into: 0.06, out: 0.04 }),
        gust(-2, -4, 0.1),
        band(0.9, [{ by: "crash", shift: -4, force: 0.9 }], { late: 0.5, db: -4, out: 0.6 }),
        cut("lids", 0.03, 0.4, { pitch: -9, db: -2, late: 0.5, out: 0.3 }),
        cut("nutshell", 1.335, 0.09, { pitch: -14, late: 0.5, out: 0.06 }),
        cut("thump", 0.215, 0.3, { pitch: -3, db: 3, late: 0.5, out: 0.18 }),
        boom(5, 0.5, 0.9),
        cut("surge", 0.1, 0.9, { db: -4, late: 0.52, into: 0.02, out: 0.6 }),
      ),
      3,
      1,
    ),
  },
};

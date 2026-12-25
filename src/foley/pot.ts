import type { Cut, Dish, Strike } from "./brew.ts";
import { air, band, boom, cut, dish, gust, knock, louder, plop, wet } from "./parts.ts";

const thump = (pitch: number, db: number, late = 0) =>
  cut("thump", 0.215, 0.26, { pitch, db, late, out: 0.14 });

const drip = (at: number, pitch: number, db = 0, late = 0) =>
  cut("drip", at, 0.14, { pitch, db, late, out: 0.08 });

const rattle = (count: number, gap: number, late = 0): Cut[] =>
  Array.from({ length: count }, (_, turn) =>
    cut("lid", 0.045, 0.09, {
      pitch: turn % 2 === 0 ? 3 : 5,
      db: -6 + (6 * turn) / count,
      late: late + turn * gap,
      out: 0.05,
    }),
  );

const sizzle = (secs: number, db: number, late = 0) =>
  cut("sear", 0.03, secs, { db, late, into: 0.004, out: secs * 0.6, over: 1600 });

const ping = (note: string, at: number, force = 0.8): Strike => ({
  by: "bowl",
  note,
  at,
  force,
});

const stomp = (shift: number, force: number, at = 0): Strike => ({
  by: "taiko",
  shift,
  force,
  at,
});

const batten = (at: number, force: number, shift = -4): Strike => ({
  by: "clapper",
  shift,
  force,
  at,
});

export const FIGHT: Record<string, Dish> = {
  windUlt: dish(
    band(0.5, [batten(0, 0.7), batten(0.085, 0.8), batten(0.165, 0.9), batten(0.24, 1, -6)], {
      out: 0.14,
    }),
    cut("whistleUp", 0.45, 0.34, { pitch: -4, db: -9, into: 0.05, out: 0.08 }),
  ),
  wind: dish(
    cut("elastic", 3.69, 0.2, { pitch: -2, bend: 6, db: -2, into: 0.01, out: 0.1, over: 300 }),
    air(2, -3, -4, 0, 0.18),
  ),
  aimed: louder(
    dish(
      ...rattle(4, 0.055),
      band(
        0.6,
        [
          { by: "muted", note: "A5", at: 0, force: 0.9, secs: 0.08 },
          { by: "muted", note: "D#6", at: 0.1, force: 1, secs: 0.16 },
        ],
        { out: 0.2 },
      ),
    ),
    -1,
  ),
  spurt: dish(
    plop(3.47, -6, 0),
    cut("breath", 4.5, 0.24, { pitch: 9, bend: 5, db: -4, into: 0.01, out: 0.1, over: 500 }),
  ),
  thud0: louder(
    dish(
      thump(0, 0),
      cut("meat", 0, 0.12, { pitch: 3, db: -1, out: 0.08, over: 350, lift: [1400, 5] }),
      band(0.3, [stomp(-2, 0.9)], { db: -4, out: 0.16 }),
    ),
    1,
  ),
  thud1: louder(
    dish(
      thump(-2, 0),
      cut("flesh", 0.03, 0.14, { pitch: 5, db: -1, out: 0.09, over: 350, lift: [1500, 5] }),
      band(0.3, [stomp(0, 0.9)], { db: -4, out: 0.16 }),
    ),
    1,
  ),
  gonk: louder(
    dish(
      cut("bamboo", 0.1, 0.6, { pitch: -2, db: 2, out: 0.35 }),
      band(1.3, [{ by: "tubular", note: "A4", force: 0.8 }], { db: -6, out: 0.8 }),
      knock(-3, -2),
    ),
    2,
  ),
  bag0: dish(
    cut("quilt", 4.55, 0.16, { pitch: 6, out: 0.09, over: 90 }),
    cut("stone", 0.97, 0.12, { pitch: -7, db: -5, out: 0.08 }),
  ),
  bag1: dish(
    cut("quilt", 6.03, 0.16, { pitch: 5, out: 0.09, over: 90 }),
    cut("swish", 0.03, 0.16, { pitch: -4, db: -6, out: 0.1 }),
  ),
  core0: dish(
    cut("drawer", 0.335, 0.14, { pitch: -3, out: 0.08 }),
    band(0.18, [{ by: "rim", shift: -7, force: 0.9 }], { db: -2, out: 0.08 }),
  ),
  core1: dish(
    cut("teapot", 0.735, 0.12, { pitch: -5, out: 0.07 }),
    band(0.18, [{ by: "rim", shift: -10, force: 0.9 }], { db: -2, out: 0.08 }),
  ),
  ball0: dish(plop(0.06, -4), knock(-2, -5)),
  ball1: dish(plop(1.93, -5), knock(0, -5)),
  aku0: dish(
    cut("squelch", 1.14, 0.16, { pitch: -8, out: 0.09 }),
    cut("mud", 0, 0.12, { pitch: -9, db: -2, out: 0.07 }),
  ),
  pop0: dish(plop(0.06, 2), drip(2.03, 5, -6, 0.02)),
  pop1: dish(plop(1.93, 4), drip(1.09, 3, -6, 0.02)),
  pop2: dish(plop(3.47, 6), drip(4.1, 4, -6, 0.02)),
  splash0: dish(cut("swish", 0.03, 0.24, { pitch: 2, out: 0.14, over: 260 })),
  splash1: dish(wet(0, 0, 1, 0.42), cut("stone", 0.97, 0.16, { db: -4, out: 0.1 })),
  splash2: louder(
    dish(
      cut("surge", 0.1, 0.8, { out: 0.5, over: 160 }),
      thump(-3, -2),
      cut("stone", 0.97, 0.2, { pitch: -6, db: -2, out: 0.14 }),
    ),
    2,
  ),
  dive0: dish(
    cut("drip", 2.03, 0.2, { pitch: -7, db: 1, out: 0.1 }),
    cut("stone", 0.97, 0.18, { pitch: -5, out: 0.12 }),
    cut("boil", 1.0, 0.4, { pitch: -2, db: -6, late: 0.08, into: 0.03, out: 0.25 }),
  ),
  dive1: dish(
    wet(0, 0, 4, 0.36),
    cut("breath", 0.47, 0.16, { pitch: 4, db: -6, late: 0.04, into: 0.01, out: 0.1 }),
  ),
  heal: dish(
    cut("boil", 1.05, 0.5, { pitch: 5, db: -4, into: 0.03, out: 0.3 }),
    band(
      0.9,
      [
        { by: "chimes", note: "F#5", force: 0.5 },
        { by: "chimes", note: "A5", at: 0.09, force: 0.5 },
      ],
      { out: 0.6 },
    ),
  ),
  dish0: dish(cut("stack", 0.115, 0.2, { pitch: 2, out: 0.1 })),
};

export const TALE: Record<string, Dish> = {
  prime: louder(
    dish(
      sizzle(0.9, -8),
      band(
        1.9,
        [
          ping("F#6", 0, 0.9),
          ping("A6", 0.075, 0.85),
          ping("B6", 0.15, 0.9),
          ping("D7", 0.225, 1),
          { by: "glock", note: "F#6", at: 0, force: 0.7 },
          { by: "glock", note: "A6", at: 0.075, force: 0.7 },
          { by: "glock", note: "B6", at: 0.15, force: 0.75 },
          { by: "glock", note: "D7", at: 0.225, force: 0.9 },
          { by: "chimes", note: "D5+F#5+A5", at: 0.225, force: 0.7 },
          { by: "counterBell", at: 0.45, force: 0.9 },
        ],
        { out: 0.9 },
      ),
      band(0.6, [stomp(3, 0.8), stomp(3, 1, 0.225)], { db: -7, out: 0.2 }),
    ),
    2,
  ),
  primeMate: louder(
    dish(
      band(
        0.7,
        [
          ping("B6", 0, 0.7),
          ping("D7", 0.075, 0.8),
          { by: "glock", note: "D7", at: 0.075, force: 0.5 },
        ],
        { out: 0.4 },
      ),
    ),
    -4,
  ),
  primeFoe: louder(
    dish(
      band(
        0.7,
        [
          ping("D6", 0, 0.8),
          ping("G#5", 0.09, 0.9),
          { by: "muted", note: "G#4", at: 0.09, force: 0.7, secs: 0.2 },
        ],
        { out: 0.4 },
      ),
    ),
    -3,
  ),
  open: louder(
    dish(
      boom(0, 0, 1.4),
      band(1, [batten(0, 1, -5)], { out: 0.5 }),
      band(1.4, [{ by: "gong", shift: 5, force: 0.6, at: 0.01 }], { db: -8, out: 0.9 }),
    ),
    1,
  ),
  warm: dish(
    cut("boil", 1.36, 0.6, { pitch: 2, db: -3, into: 0.05, out: 0.3 }),
    band(0.7, [ping("F#6", 0.02, 0.6), ping("A6", 0.12, 0.7)], { out: 0.4 }),
  ),
  over: louder(
    dish(
      ...rattle(11, 0.062),
      sizzle(1, 0, 0.12),
      band(
        1,
        [
          { by: "muted", note: "D6", at: 0.02, force: 0.9, secs: 0.12 },
          { by: "muted", note: "G#5", at: 0.2, force: 0.95, secs: 0.12 },
          { by: "muted", note: "D6", at: 0.38, force: 0.9, secs: 0.12 },
          { by: "muted", note: "G#5", at: 0.56, force: 1, secs: 0.2 },
        ],
        { db: -3, out: 0.2 },
      ),
    ),
    1,
  ),
  raw: dish(sizzle(0.5, 0), cut("drip", 2.03, 0.16, { pitch: -3, db: -2, late: 0.04, out: 0.1 })),
  level: louder(
    dish(
      band(
        0.9,
        [
          ping("A5", 0, 0.8),
          ping("D6", 0.07, 0.85),
          ping("F#6", 0.14, 0.95),
          { by: "tick", at: 0, force: 0.8 },
          { by: "clap", at: 0.14, force: 0.8 },
        ],
        { out: 0.5 },
      ),
    ),
    -1,
  ),
  shaken: dish(
    ...[0, 0.11, 0.22].map((late) =>
      cut("salt", 8.0, 0.1, { pitch: 2, db: -1, late, into: 0.01, out: 0.06, over: 1500 }),
    ),
    band(0.9, [ping("D6", 0.3, 0.8), ping("A6", 0.37, 0.8)], { out: 0.4 }),
  ),
  dripped: dish(
    drip(2.03, 7, 0),
    drip(1.09, 9, -1, 0.11),
    drip(4.1, 12, -2, 0.21),
    band(0.9, [ping("D6", 0.3, 0.8), ping("B6", 0.37, 0.8)], { out: 0.4 }),
  ),
  grated: dish(
    ...[0, 0.12].map((late) =>
      cut("noodles", 1.58, 0.13, { pitch: -5, late, into: 0.01, out: 0.05, over: 700 }),
    ),
    band(0.9, [ping("D6", 0.3, 0.8), ping("F#6", 0.37, 0.8)], { out: 0.4 }),
  ),
  cracked: dish(
    cut("eggshell", 1.025, 0.2, { pitch: -2, db: 1, out: 0.1 }),
    plop(0.06, -3, 0, 0.16),
    band(0.9, [ping("D6", 0.3, 0.8), ping("D7", 0.37, 0.8)], { out: 0.4 }),
  ),
  topple: louder(
    dish(
      cut("wobble", 0.18, 1.35, { pitch: -2, into: 0.004, out: 0.25 }),
      thump(-1, 0),
      cut("stack", 0.115, 0.2, { pitch: -4, db: -1, out: 0.1 }),
    ),
    1,
  ),
  mine: louder(
    dish(
      cut("whistleDown", 0.1, 0.85, { pitch: -2, db: -5, into: 0.03, out: 0.1 }),
      cut("lids", 0.03, 0.5, { pitch: -5, out: 0.35 }),
      thump(-4, 0),
      cut("stone", 0.97, 0.2, { pitch: -8, db: 1, late: 0.92, out: 0.14 }),
      wet(0, 0.93, -4, 0.6),
    ),
    2,
  ),
  cash: louder(
    dish(
      cut("cash", 0.5, 1.1, { into: 0.004, out: 0.6 }),
      band(0.9, [ping("A6", 0.02, 0.8), ping("D7", 0.1, 0.9)], { db: -3, out: 0.5 }),
    ),
    2,
  ),
  tip: louder(dish(cut("register", 0.08, 0.5, { out: 0.3 })), -2),
  fridge: dish(
    cut("fridge", 0.92, 0.5, { pitch: 3, into: 0.006, out: 0.25, over: 70 }),
    cut("stack", 0.115, 0.2, { db: -5, late: 0.36, out: 0.1 }),
    plop(0.06, 0, -3, 0.36),
  ),
  burst: louder(
    dish(
      cut("tear", 1.1, 0.2, { pitch: -4, out: 0.1 }),
      cut("surge", 0.1, 1.4, { pitch: -2, late: 0.1, into: 0.01, out: 0.8 }),
      cut("smoke", 0, 0.45, { pitch: -5, db: 3, late: 0.08, out: 0.28 }),
      boom(4, 0.08, 1.1),
      cut("coin", 0.11, 0.9, { pitch: -3, db: -9, late: 0.3, out: 0.5 }),
    ),
    4,
    1,
  ),
  crumble: louder(
    dish(
      band(3, [{ by: "gong", force: 1 }], { out: 1.6 }),
      boom(3, 0, 1.2),
      ...Array.from({ length: 12 }, (_, turn) =>
        cut("shells", turn % 2 === 0 ? 0.27 : 0.115, 0.18, {
          pitch: -10 - (turn % 4) * 1.5,
          db: 1 - turn * 0.5,
          late: 0.05 + turn * 0.11,
          out: 0.1,
        }),
      ),
      cut("surge", 0.1, 2, { pitch: -5, db: -1, late: 0.3, into: 0.1, out: 1.2 }),
    ),
    4,
    1,
  ),
  turnOurs: dish(
    cut("coin", 0.11, 0.42, { pitch: -2, db: -6, out: 0.1 }),
    band(
      0.9,
      [
        { by: "marimba", note: "A4", at: 0.2, force: 0.8 },
        { by: "marimba", note: "D5", at: 0.3, force: 0.9 },
        { by: "xylo", note: "A5", at: 0.2, force: 0.7 },
        { by: "xylo", note: "D6", at: 0.3, force: 0.8 },
        { by: "tick", at: 0.2, force: 0.7 },
      ],
      { out: 0.4 },
    ),
  ),
  turnTheirs: dish(
    cut("coin", 0.11, 0.42, { pitch: -5, db: -6, out: 0.1 }),
    band(
      0.9,
      [
        { by: "marimba", note: "D5", at: 0.2, force: 0.8 },
        { by: "marimba", note: "G#4", at: 0.3, force: 0.9 },
        { by: "xylo", note: "D6", at: 0.2, force: 0.7 },
        { by: "xylo", note: "G#5", at: 0.3, force: 0.8 },
        { by: "tick", at: 0.2, force: 0.7 },
      ],
      { out: 0.4 },
    ),
  ),
  scumRises: louder(
    dish(
      cut("boil", 0.6, 1.7, { pitch: -9, db: 2, into: 0.15, out: 0.6 }),
      cut("squelch", 0.2, 0.9, { pitch: -10, db: -3, late: 0.2, into: 0.05, out: 0.4 }),
      band(2, [{ by: "conch", note: "D#4", at: 0.1, force: 0.8, secs: 1.1 }], { db: -1, out: 0.7 }),
      boom(-1, 0.1),
    ),
    2,
  ),
  scumGone: louder(
    dish(
      cut("pour", 0.6, 0.7, { pitch: 1, bend: 6, into: 0.02, out: 0.35 }),
      cut("ladle", 0.31, 0.5, { db: -3, late: 0.05, out: 0.35 }),
      band(
        1.4,
        [
          ping("D6", 0.3, 0.8),
          ping("F#6", 0.38, 0.8),
          ping("A6", 0.46, 0.8),
          ping("D7", 0.54, 0.9),
        ],
        { out: 0.6 },
      ),
    ),
    1,
  ),
  ladleAim: louder(
    dish(
      cut("ladle", 0.31, 0.9, { pitch: -3, out: 0.6 }),
      gust(-6, -1, 0.05),
      cut("whistleDown", 0.05, 0.6, { pitch: -7, db: -10, late: 0.1, into: 0.08, out: 0.15 }),
    ),
    2,
  ),
  ladlePour: louder(
    dish(
      cut("surge", 0.1, 1.9, { pitch: -3, db: 2, into: 0.01, out: 1.1 }),
      cut("pour", 0.6, 1.8, { pitch: -5, into: 0.05, out: 1 }),
      thump(-5, 2),
      boom(1),
    ),
    4,
  ),
  hashiSeek: dish(
    band(
      0.6,
      [
        { by: "clapper", shift: -7, force: 0.8 },
        { by: "clapper", shift: -5, at: 0.16, force: 0.95 },
      ],
      { out: 0.25 },
    ),
  ),
  hashiMine: louder(
    dish(
      band(
        0.6,
        [
          { by: "clapper", shift: -5, force: 1 },
          { by: "clapper", shift: -5, at: 0.12, force: 1 },
          { by: "clapper", shift: -5, at: 0.24, force: 1 },
        ],
        { out: 0.2 },
      ),
      band(
        0.7,
        [
          { by: "muted", note: "D5+G#5", at: 0, force: 0.9, secs: 0.09 },
          { by: "muted", note: "D5+G#5", at: 0.12, force: 0.9, secs: 0.09 },
          { by: "muted", note: "D5+G#5", at: 0.24, force: 1, secs: 0.24 },
        ],
        { db: -2, out: 0.2 },
      ),
    ),
    2,
  ),
  hashiSnap: louder(
    dish(
      band(
        0.7,
        [
          { by: "clapper", shift: -10, force: 1.1 },
          { by: "clapper", shift: -5, force: 1 },
        ],
        { db: 3, out: 0.4 },
      ),
      boom(3, 0, 1),
      cut("nutshell", 1.335, 0.09, { pitch: -10, out: 0.05 }),
      cut("surge", 0.1, 0.9, { db: -4, late: 0.03, into: 0.01, out: 0.5 }),
    ),
    5,
    1,
  ),
  hashiLift: louder(
    dish(
      cut("whistleUp", 0.15, 1, { pitch: 0, db: -3, into: 0.05, out: 0.12 }),
      cut("surge", 0.3, 0.8, { pitch: 3, into: 0.02, out: 0.5 }),
      ...[0.45, 0.62, 0.75].map((late, turn): Cut => drip(2.03, 4 + turn * 2, -4, late)),
    ),
    1,
  ),
  hashiAway: dish(cut("sticks", 2.12, 0.6, { pitch: -6, out: 0.3 }), air(3, -5, -6, 0, 0.2)),
  come: louder(
    dish(
      band(
        0.6,
        [
          { by: "whistle", at: 0, force: 0.8 },
          { by: "whistle", at: 0.2, shift: 2, force: 0.9 },
        ],
        { out: 0.15 },
      ),
    ),
    -1,
  ),
  back: louder(
    dish(...[0, 0.13, 0.26].map((late) => cut("wok", 0.52, 0.16, { pitch: -2, late, out: 0.09 }))),
    -1,
  ),
  push: dish(band(0.8, [stomp(2, 0.8), stomp(2, 0.8, 0.16), stomp(0, 1, 0.32)], { out: 0.3 })),
  thanks: louder(dish(band(0.8, [ping("A6", 0, 0.8), ping("F#6", 0.12, 0.8)], { out: 0.4 })), -3),
  aye: louder(
    dish(
      band(
        0.4,
        [
          { by: "clap", force: 0.9 },
          { by: "clap", at: 0.13, force: 0.9 },
        ],
        { out: 0.1 },
      ),
    ),
    -2,
  ),
  cheer: louder(dish(cut("parade", 7.1, 4, { into: 0.15, out: 1.8, over: 250 })), 2),
  price: dish(
    cut("ceramic", 0.02, 0.09, { pitch: -2, out: 0.05 }),
    cut("register", 0.08, 0.3, { pitch: 5, db: -3, late: 0.03, out: 0.2 }),
  ),
  wanted: dish(
    band(
      0.9,
      [
        { by: "clapper", shift: 2, force: 0.9 },
        { by: "gong", shift: 7, force: 0.6, at: 0.02 },
      ],
      { out: 0.6 },
    ),
    cut("cash", 0.5, 0.4, { pitch: -3, db: -5, late: 0.08, out: 0.2 }),
  ),
  frail: louder(
    dish(
      band(
        0.6,
        [
          { by: "tick", at: 0, force: 0.9 },
          { by: "tick", at: 0.14, shift: 3, force: 0.9 },
          { by: "tick", at: 0.28, force: 0.9 },
          { by: "tick", at: 0.42, shift: 3, force: 0.9 },
        ],
        { out: 0.1 },
      ),
      cut("lids", 0.03, 0.4, { pitch: -7, db: -3, out: 0.3 }),
    ),
    -1,
  ),
  simmer: {
    layers: [cut("simmer", 1, 4.6, { into: 0.001, out: 0.001, over: 140, under: 7000 })],
    db: -4,
    loop: 4,
  },
  scorch: {
    layers: [cut("fry", 0.6, 2.9, { into: 0.001, out: 0.001, over: 900 })],
    db: -4,
    loop: 2.4,
  },
};

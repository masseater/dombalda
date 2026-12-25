import { Vector3 } from "three/webgpu";
import { clamp, ease, mix, TAU } from "#/math.ts";
import { Stance } from "#/flock/index.ts";
import { mixPaint, paintOf } from "#/gloss/index.ts";
import {
  ball,
  block,
  curve,
  graded,
  joined,
  kneaded,
  lathe,
  mottle,
  placed,
  RESIN,
  sheet,
  skin,
  strand,
} from "#/mold/index.ts";
import type { Cast, Coat, Point } from "#/mold/index.ts";
import { AKA, AKU_RULE, diceOf, SHIRO } from "#/rules/index.ts";
import { held } from "./prop.ts";
import type { Play, Prop } from "./prop.ts";
import type { Effect, Lying, Workshop } from "./repertoire.ts";
import { arc, around, crest } from "./sculpts.ts";

const FOAM = paintOf(0xfffdf4);
const OIL = paintOf(0xf2b84a);
export const SHIME_FALL = 0.85;
const AXLE = new Vector3(0, 0, 1);

function within({ age, step }: Play, moment: number): boolean {
  return age >= moment && age - step < moment;
}

const BROWN = paintOf(0xc08a52);

const streaked = (foam: number, oil: number, deep = 0): Coat => {
  const paint = mixPaint(mixPaint(BROWN, OIL, oil), FOAM, foam);
  return { ...RESIN, raw: paint, done: paint, dyed: 1 - Math.max(foam, oil * 0.85, deep * 0.5) };
};

interface Gush {
  high: number;
  waist: number;
  cap: number;
  droop: number;
  skirt: number;
  loose: number;
}

const GUSHES: readonly Gush[] = [
  { high: 0.22, waist: 0.24, cap: 0.2, droop: 0.05, skirt: 0.36, loose: 0 },
  { high: 0.62, waist: 0.13, cap: 0.17, droop: 0.03, skirt: 0.34, loose: 0.1 },
  { high: 0.94, waist: 0.085, cap: 0.2, droop: 0.05, skirt: 0.32, loose: 0.2 },
  { high: 1, waist: 0.062, cap: 0.32, droop: 0.12, skirt: 0.3, loose: 0.3 },
  { high: 0.92, waist: 0.046, cap: 0.42, droop: 0.27, skirt: 0.3, loose: 0.36 },
  { high: 0.62, waist: 0.05, cap: 0.4, droop: 0.34, skirt: 0.36, loose: 0.42 },
  { high: 0.24, waist: 0.12, cap: 0.24, droop: 0.12, skirt: 0.46, loose: 0.3 },
];

function gush(pose: Gush, seed: number): Cast {
  const dice = diceOf(seed);
  const { high, waist, cap, droop, skirt, loose } = pose;
  const lobes = 11;
  const talls = Array.from({ length: lobes }, () => dice.between(0.6, 1.25));
  const lobe = (a: number) => {
    const at = ((a / TAU + 1) % 1) * lobes;
    const off = Math.abs(at - Math.round(at)) * 2;
    return talls[Math.round(at) % lobes]! * (1 - off ** 2) ** 2;
  };
  const rounds = [
    skirt,
    skirt * 0.62,
    waist * 1.25,
    waist,
    waist * 0.92,
    waist * 1.25,
    cap * 0.72,
    cap,
    cap * 0.86,
    cap * 0.4,
    0,
  ];
  const highs = [
    -0.02,
    0.03,
    high * 0.2,
    high * 0.45,
    high * 0.66,
    high * 0.8,
    high * 0.88 - droop * 0.4,
    high * 0.9 - droop,
    high * 0.96 - droop * 0.45,
    high * 1.02,
    high,
  ];
  const bell = skin({
    across: lobes * 10,
    along: 44,
    loop: true,
    shape: (u, v) => {
      const a = -u * TAU;
      const rim = clamp(1 - Math.abs(v - 0.7) / 0.2, 0, 1);
      const foot = clamp(1 - v / 0.16, 0, 1);
      const r =
        Math.max(0, curve(rounds, v)) *
        (1 + rim * (lobe(a) * 1.05 - 0.58) + foot * (lobe(a + 0.3) * 0.4 - 0.2) + ropes(a, v));
      const sag = rim * (lobe(a) * 0.9 - 0.75) * droop;
      return [Math.cos(a) * r, curve(highs, v) - sag, Math.sin(a) * r];
    },
    coat: (u, v) => {
      const a = -u * TAU;
      const rim = clamp(1 - Math.abs(v - 0.7) / 0.13, 0, 1);
      const curls = Math.sin(a * 5 + v * 19) * 0.5 + 0.5;
      const foam = clamp((rim * (0.55 + lobe(a) * 0.5) + (v < 0.05 ? 1 : 0) - 0.62) * 9, 0, 1);
      const valley = clamp(0.35 - ropes(a, v) * 4 - rim * (lobe(a) - 0.3), 0, 1);
      return streaked(foam, clamp((curls - 0.93) * 16, 0, 1) * (v < 0.6 ? 0.9 : 0.2), valley);
    },
  });
  const drops = talls.map((tall, at) => {
    const a = (at / lobes) * TAU + 0.2;
    const r = cap * (1.1 + loose * tall);
    return placed(
      ball(0.014 + 0.018 * tall, () => (at % 3 === 0 ? streaked(1, 0) : RESIN), 10),
      {
        at: [Math.cos(a) * r, high * 0.9 - droop + loose * (tall - 0.7) * 0.7, Math.sin(a) * r],
        size: [1, 1.3, 1],
      },
    );
  });
  return joined([bell, ...drops]);
}

function ropes(a: number, v: number): number {
  const body = Math.sin(clamp((v - 0.12) / 0.5, 0, 1) * Math.PI);
  return body * (Math.sin(a * 4 + v * 14) * 0.13 + Math.sin(a * 7 - v * 9) * 0.07);
}

const FRIED = [0xb06a1f, 0xf0c878] as const;
const PITH = [0xeec98a, 0xfbeacb] as const;

function petals(open: number): Cast {
  return around(7, (at, turn) => {
    const dice = diceOf(at + 5);
    const long = 3.1 * dice.between(0.85, 1.15);
    const lean = open * dice.between(0.9, 1.1);
    const skew = dice.between(-0.4, 0.4);
    return placed(
      sheet(
        0.24,
        (u, v) => {
          const bend = 0.12 + lean * (0.52 + v * 0.3);
          const torn = 1 - clamp((v - 0.7) / 0.3, 0, 1) * (0.4 + Math.sin(u * 17 + at) * 0.36);
          const wide = mix(1.5, 2.3, Math.sin(v * 2.1)) * torn;
          const crumple = (mottle(u * 4 + at, v * 5) - 0.5) * 0.8 * v;
          return [
            1.3 + Math.sin(bend) * v * long,
            -0.45 + Math.cos(bend) * v * long + crumple + (u - 0.5) ** 2 * 1.4 * v,
            (u - 0.5) * wide + skew * v,
          ];
        },
        (u, v) => {
          const blister = mottle(u * 9 + at, v * 11);
          const [low, high] = v > 0.86 ? PITH : FRIED;
          return graded(low, high, blister * 1.2 - 0.1, 0.9);
        },
        10,
        14,
      ),
      { turn: [0, turn, 0] },
    );
  });
}

const rice = (v: number, fold = 0.6): Coat =>
  graded(0xd9c9a4, 0xfffefa, v * 0.7 + fold * 0.75, 1.6);

interface Stretch {
  path: readonly Point[];
  thick: readonly number[];
  open: number;
}

const STRETCHES: readonly Stretch[] = [
  {
    path: [
      [0, -0.6, 0],
      [0, 1.2, 0],
      [0, 2.6, 0],
      [0, 4, 0],
    ],
    thick: [1.5, 1.6, 1.35, 0.05],
    open: 0.35,
  },
  {
    path: [
      [0, -0.6, 0],
      [0, 1.6, 0],
      [0.1, 4, 0],
      [0.1, 6, 0],
      [0.1, 7.3, 0],
    ],
    thick: [1.55, 0.95, 0.62, 1.15, 0.05],
    open: 0.9,
  },
  {
    path: [
      [0, -0.6, 0],
      [0, 1.8, 0],
      [0.3, 5, 0.1],
      [0.7, 7.4, 0.1],
      [1, 8.6, 0.1],
    ],
    thick: [1.6, 0.6, 0.3, 1, 0.05],
    open: 1.25,
  },
  {
    path: [
      [0, -0.6, 0],
      [0.1, 1.8, 0],
      [0.7, 4.4, 0.2],
      [2.1, 5.6, 0.4],
      [3.5, 4.4, 0.5],
      [3.8, 3.2, 0.5],
    ],
    thick: [1.7, 0.66, 0.3, 0.34, 0.92, 0.05],
    open: 1.35,
  },
  {
    path: [
      [0, -0.6, 0],
      [0.1, 1.2, 0],
      [0.9, 2.3, 0.2],
      [2.4, 2.2, 0.4],
      [3.6, 0.8, 0.5],
      [3.9, -0.4, 0.5],
    ],
    thick: [1.8, 0.95, 0.46, 0.42, 1, 0.3],
    open: 1.45,
  },
  {
    path: [
      [0, -0.6, 0],
      [0.2, 0.7, 0],
      [1.2, 0.9, 0.2],
      [2.6, 0.5, 0.4],
      [3.7, -0.1, 0.5],
    ],
    thick: [1.95, 1.4, 0.7, 0.7, 0.8],
    open: 1.5,
  },
];

function burst({ path, thick, open }: Stretch): Cast {
  const fold = (v: number, angle: number) =>
    Math.sin(angle * 4 + v * 9) * 0.6 + Math.sin(angle * 7 - v * 13) * 0.4;
  const lump = strand(
    path,
    (v, angle) => Math.max(0.02, curve(thick, v)) * (1 + fold(v, angle) * 0.13 * (1 - v * 0.6)),
    (u, v) => rice(v, 0.5 + fold(v, u * TAU) * 0.5),
    42,
    48,
  );
  const threads = around(7, (at, turn) => {
    const reach = 1.5 + open * 1.2;
    const top = curve(
      path.map((each) => each[1]),
      0.3 + (at % 3) * 0.08,
    );
    return strand(
      [
        [Math.cos(turn) * 0.4, top, Math.sin(turn) * 0.4],
        [Math.cos(turn) * reach * 0.55, top * 0.4, Math.sin(turn) * reach * 0.55],
        [Math.cos(turn) * reach, 0.62, Math.sin(turn) * reach],
      ],
      (v) => 0.07 + (v - 0.5) ** 2 * 0.8,
      () => rice(0.7),
      8,
      12,
    );
  });
  return joined([petals(open), lump, threads]);
}

function broken(at: Point): Coat {
  const [x, y, z] = at;
  const grit = mottle(x * 9, y * 9, z * 9);
  const outer = Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) > 0.86 ? 1 : 0;
  const speck = grit > 0.78 ? 0.8 : 0;
  return graded(
    outer ? 0x8a3f16 : 0xb8763a,
    speck ? 0xf3dfae : outer ? 0xa9561f : 0xdba765,
    speck || grit * 0.8,
    outer ? 1.3 : 0.55,
  );
}

function chunk(way: Point, seed: number): Cast {
  const body = block([0.93, 0.9, 0.93], 0.07, (at) => broken(at), 14);
  return kneaded(body, ([x, y, z], [nx, ny, nz]) => {
    const inner = Math.max(-nx * way[0], -ny * way[1], -nz * way[2]);
    const rough = (mottle(x * 2.4 + seed * 5, y * 2.4, z * 2.4) - 0.5) * (inner > 0.6 ? 0.75 : 0.1);
    return [x + nx * rough, y + ny * rough, z + nz * rough];
  });
}

const CORNERS: readonly Point[] = [
  [1, 1, 1],
  [-1, 1, 1],
  [1, 1, -1],
  [-1, 1, -1],
  [1, -1, 1],
  [-1, -1, 1],
  [1, -1, -1],
  [-1, -1, -1],
];

function froth(seed: number, count: number, spread: number, size: number, high: number): Cast {
  const dice = diceOf(seed);
  return joined(
    Array.from({ length: count }, (_, at) => {
      const share = Math.sqrt((at + 0.5) / count);
      const turn = at * 2.4 + dice.between(-0.3, 0.3);
      const round = size * dice.between(0.6, 1.3) * (1.15 - share * 0.4);
      return placed(
        ball(round, (__, v) => graded(0x8b7848, 0xf6eed6, v * 1.3 - 0.08, 2.1), 14),
        {
          at: [
            Math.cos(turn) * share * spread,
            high * (1 - share * share) * dice.between(0.7, 1.05) + round * 0.35,
            Math.sin(turn) * share * spread,
          ],
        },
      );
    }),
  );
}

const TETHERS = [
  () =>
    lathe(
      [
        [2.7, -0.03],
        [2, 0.05],
        [1.05, 0.26],
        [0.72, 0.6],
        [1.05, 0.95],
        [1.3, 1.06],
      ],
      (u, v) =>
        streaked(
          clamp((0.1 - v) * 14 + Math.sin(u * TAU * 6) * 0.4, 0, 1),
          clamp((Math.sin(u * TAU * 5 + v * 9) - 0.86) * 12, 0, 1),
        ),
      54,
      5,
      (a, v) => 1 + Math.cos(a * 7) * 0.16 * (1 - v),
    ),
  () =>
    around(8, (at, turn) => {
      const low = 1.1 + (at % 3) * 0.4;
      const wander = Math.sin(at * 3.1) * 0.4;
      return strand(
        [
          [Math.cos(turn) * (low + 0.6), -0.02, Math.sin(turn) * (low + 0.6)],
          [Math.cos(turn + 0.1) * low * 0.8, 0.12, Math.sin(turn + 0.1) * low * 0.8],
          [Math.cos(turn + wander) * 0.5, 0.5, Math.sin(turn + wander) * 0.5],
          [Math.cos(turn) * 0.8, 1.02, Math.sin(turn) * 0.8],
        ],
        (v) => 0.07 + Math.abs(v - 0.55) ** 1.8 * 0.95,
        (_, v) => streaked(v < 0.12 ? 1 : 0, at % 3 === 0 ? 1 : 0),
        9,
        22,
      );
    }),
  () =>
    around(9, (at, turn) => {
      const long = 2.4 + (at % 3) * 1.7;
      const r = 0.45 + (at % 2) * 0.4;
      const x = Math.cos(turn) * r;
      const z = Math.sin(turn) * r;
      return strand(
        [
          [x, 0.3, z],
          [x * 1.05, -long * 0.5, z * 1.05],
          [x, -long, z],
        ],
        (v) => 0.2 * (1 - v) + 0.05 + clamp((v - 0.84) * 6, 0, 1) * 0.13,
        () => RESIN,
        9,
        16,
      );
    }),
] as const;

const TWINS = [
  { side: AKA, at: -2.2 },
  { side: SHIRO, at: 2.2 },
] as const;
const SWIRLS = [1.7, 2.6, 3.5, 4.3];

export class Spectacle {
  readonly awa: Lying;
  readonly bag: Effect;
  readonly core: Effect;
  readonly flip: Effect;
  readonly shime: Effect;
  readonly #tethers: Prop;
  readonly #stance = new Stance();

  constructor({ prop, fling, splash, jolt }: Workshop) {
    const arm = AKU_RULE.slam.arm;
    const froths = prop(3, 4 / arm, [
      () => froth(3, 9, 0.42, 0.1, 0.06),
      () => froth(4, 16, 0.62, 0.13, 0.12),
      () => froth(5, 24, 0.8, 0.16, 0.2),
      () => froth(6, 30, 0.95, 0.18, 0.32),
    ]);
    const columns = prop(3, 12, [
      () => froth(7, 26, 0.62, 0.22, 0.95),
      () => froth(8, 28, 0.58, 0.24, 1.45),
      () => froth(9, 28, 0.78, 0.22, 1.2),
      () => froth(10, 26, 1.05, 0.17, 0.42),
    ]);
    const gushes = prop(
      2,
      11,
      GUSHES.map((pose, at) => () => gush(pose, 21 + at)),
    );
    const bursts = prop(
      4,
      11,
      STRETCHES.map((stretch) => () => burst(stretch)),
    );
    const chunks = CORNERS.map((way, at) => prop(2, 1, [() => chunk(way, at)]));
    const swirls = prop(
      3,
      12,
      SWIRLS.map(
        (round, at) => () =>
          around(3, (_, turn) =>
            crest(arc(turn, turn + 1.7, round * 0.72, round), {
              high: 1.05 - at * 0.17,
              deep: 0.55,
              claws: 4,
            }),
          ),
      ),
    );
    this.#tethers = prop(1, 1, TETHERS);
    this.awa = {
      lie: (play) => {
        if (play.age < arm) froths.put(play, { turn: play.seed });
      },
      burst: {
        secs: columns.secs,
        start: (play) => {
          splash(play, play.size * 0.9, 12);
          jolt(play.x, play.z, 0.6);
          fling("bubble", 9, {
            ...play,
            from: play.size * 0.4,
            out: [2, 7],
            up: [6, 11],
            size: [0.16, 0.5],
            rest: 0.8,
          });
        },
        draw: (play) => {
          columns.put(play, { turn: play.seed });
        },
      },
    };
    const last = STRETCHES.length - 1;
    this.bag = {
      secs: 3.2,
      draw: (play) => {
        const sunk = ease((play.age - 1.9) / 1.2);
        bursts.put(play, {
          age: Math.min(play.age, last / 11 + 0.01),
          size: 1.12,
          y: -sunk * 3.4,
          turn: play.seed,
        });
      },
    };
    this.core = {
      secs: 4.6,
      draw: (play) => {
        if (within(play, 0.34)) {
          splash(play, 7, 60);
          jolt(play.x, play.z, 2);
        }
        gushes.put(play, { age: play.age - 0.36, size: 15, turn: play.seed });
        gushes.put(play, { age: play.age - 1.02, size: 8, turn: play.seed + 1 });
        chunks.forEach((each, at) => {
          this.#crumble(each, CORNERS[at]!, held(play.age, 14), at, play);
        });
      },
    };
    this.flip = {
      secs: swirls.secs + 0.08,
      draw: (play) => {
        swirls.put(play, { size: 1, turn: -held(play.age) * 7 });
        swirls.put(play, { age: play.age - 0.16, size: 1.3, turn: 1 - held(play.age) * 5 });
      },
    };
    this.shime = {
      secs: SHIME_FALL + 1.5,
      draw: (play) => {
        if (within(play, SHIME_FALL)) {
          splash(play, 10, 90);
          jolt(play.x, play.z, 2.2);
        }
        for (const { side, at } of TWINS) {
          const spot = { ...play, side, x: at, z: at * 0.6 };
          gushes.put(spot, { age: play.age - SHIME_FALL + at * 0.03, size: 18 - at, turn: at });
        }
      },
    };
  }

  #crumble(each: Prop, way: Point, age: number, at: number, play: Play): void {
    const [dx, up, dz] = way;
    const late = up > 0 ? 0.3 + (at % 4) * 0.05 : 0.42 + (at % 4) * 0.04;
    const gone = Math.max(0, age - late);
    const crack = ease(age / 0.16) * 0.09;
    const slide = 1 - Math.exp(-gone * (up > 0 ? 3 : 2.2));
    const far = 0.95 + crack + slide * (up > 0 ? 3.7 : 1.5) * (0.8 + mottle(at, 3) * 0.5);
    const leap = up > 0 ? gone * 5.6 - gone * gone * 11 : -gone * 0.5;
    const sunk = ease((age - 2.6) / 1.4) * 2.6;
    const floor = up > 0 ? 0.5 : 0.7;
    const high = Math.max(floor, 0.92 + up * (0.92 + crack) + leap) - sunk;
    const roll = clamp(gone / 0.62, 0, 1) * (up > 0 ? 1.45 : 0.34) * (0.7 + mottle(at, 9) * 0.6);
    const shake = age < late ? Math.sin(age * 90 + at) * 0.04 : 0;
    this.#stance
      .at(play.x + dx * far + shake, high, play.z + dz * far)
      .turn(Math.atan2(-dz, dx))
      .turn(-roll, AXLE)
      .turn(-Math.atan2(-dz, dx));
    each.at(0)?.add(this.#stance.size(1).matrix, play.side);
  }

  tether(play: Play, high: number): void {
    if (high < 9) this.#tethers.put(play, { age: high < 3.4 ? 0 : 1, size: 1.15, high });
    else if (high < 40) this.#tethers.put(play, { age: 2, size: 1.15, y: high });
  }
}

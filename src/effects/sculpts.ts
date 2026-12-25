import { clamp, mix, TAU } from "#/math.ts";
import { mixPaint, paintOf } from "#/gloss/index.ts";
import {
  ball,
  curve,
  graded,
  joined,
  kneaded,
  mottle,
  placed,
  plain,
  RESIN,
  sheet,
  skin,
  strand,
  tube,
} from "#/mold/index.ts";
import type { Cast, Coat, Point } from "#/mold/index.ts";
import { diceOf } from "#/rules/index.ts";

export type Recipe = () => Cast;

type Flat = readonly [number, number];

interface Rail {
  x: number;
  z: number;
  ox: number;
  oz: number;
}

export type Track = (v: number) => Rail;

export function arc(from: number, to: number, radius: number, end = radius): Track {
  return (v) => {
    const turn = mix(from, to, v);
    const r = mix(radius, end, v);
    return { x: Math.cos(turn) * r, z: Math.sin(turn) * r, ox: Math.cos(turn), oz: Math.sin(turn) };
  };
}

export function line(from: Flat, to: Flat, way: 1 | -1 = 1): Track {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const ox = ((to[1] - from[1]) / long) * way;
  const oz = (-(to[0] - from[0]) / long) * way;
  return (v) => ({ x: mix(from[0], to[0], v), z: mix(from[1], to[1], v), ox, oz });
}

export const domed = (v: number) => Math.sin(clamp(v, 0, 1) * Math.PI) ** 0.55;
export const leading = (v: number) => domed(v) * mix(0.35, 1, v);

const FOAM = paintOf(0xfffdf4);
const OIL = paintOf(0xf2b84a);

interface Crest {
  high: number;
  deep: number;
  curl?: number;
  claws?: number;
  ends?: (v: number) => number;
  coat?: (u: number, v: number, lip: number) => Coat;
}

const section = (curl: number): readonly Point[] => [
  [-0.9, -0.08, 0],
  [-0.52, 0.3, 0],
  [-0.24, 0.72, 0],
  [0.02, 0.98, 0.1],
  [0.06 + 0.42 * curl, 1.06 - 0.02 * curl, 0.55],
  [0.1 + 0.85 * curl, 0.9 - 0.3 * curl, 1],
  [0.05 + 0.48 * curl, 0.84 - 0.1 * curl, 0.7],
  [-0.02, 0.58, 0.05],
  [0.05, 0.26, 0],
  [0.42, -0.08, 0],
];

export function crest(track: Track, spec: Crest, along = 40): Cast {
  const { high, deep, curl = 1, claws = 7, ends = domed, coat } = spec;
  const points = section(curl);
  const rims = [0, 1, 2].map((axis) => {
    const list = points.map((each) => each[axis]!);
    return [list.at(-1)!, ...list, list[0]!, list[1]!];
  });
  const cut = (axis: number, u: number) =>
    curve(rims[axis]!, (1 + u * points.length) / (points.length + 2));
  const clawed = (v: number) =>
    claws === 0 ? 0 : (0.5 + 0.5 * Math.cos((v * claws + Math.sin(v * 17) * 0.12) * TAU)) ** 2;
  return skin({
    across: 26,
    along,
    loop: true,
    shape: (u, v) => {
      const grow = ends(v);
      const lip = clamp(cut(2, u), 0, 1) * clawed(v);
      const r = (cut(0, u) + lip * 0.42 * curl) * deep * mix(0.4, 1, grow);
      const y = (cut(1, u) - lip * 0.24 * curl) * high * grow;
      const { x, z, ox, oz } = track(v);
      return [x + ox * r, y, z + oz * r];
    },
    coat: (u, v) => {
      const lip = clamp(cut(2, u), 0, 1);
      if (coat) return coat(u, v, lip);
      const foam = clamp((lip + clawed(v) * lip * 0.5 - 0.4) * 16, 0, 1);
      const wander = Math.sin(v * claws * 2.3) * 1.4 + u * 7;
      const streak = clamp(Math.sin(v * claws * TAU * 1.2 + wander) * 6 - 4.4, 0, 1) * (1 - foam);
      return {
        raw: mixPaint(OIL, FOAM, foam),
        done: mixPaint(OIL, FOAM, foam),
        shine: 1.5,
        dyed: 1 - Math.max(foam, streak * 0.7),
      };
    },
  });
}

interface Crown {
  round: number;
  high: number;
  flare: number;
  spike: number;
  loose: number;
}

const CROWNS: readonly Crown[] = [
  { round: 0.42, high: 0.55, flare: 0.12, spike: 0.35, loose: 0 },
  { round: 0.62, high: 0.8, flare: 0.3, spike: 0.8, loose: 0 },
  { round: 0.8, high: 0.72, flare: 0.44, spike: 1.05, loose: 0.22 },
  { round: 0.93, high: 0.42, flare: 0.5, spike: 0.85, loose: 0.5 },
  { round: 1.02, high: 0.16, flare: 0.4, spike: 0.3, loose: 0.62 },
];

function crown(pose: Crown, seed: number, count: number): Cast {
  const dice = diceOf(seed);
  const talls = Array.from({ length: count }, () => dice.between(0.55, 1.15));
  const peak = (a: number) => {
    const at = ((((a / TAU) % 1) + 1) % 1) * count;
    const off = Math.abs(at - Math.round(at)) * 2;
    return talls[Math.round(at) % count]! * (1 - off) ** 1.8;
  };
  const tinted = (foam: number): Coat => ({ ...RESIN, raw: FOAM, done: FOAM, dyed: 1 - foam });
  const frothy = (u: number) => 0.8 + Math.sin(u * TAU * count * 2.7) * 0.05;
  const wall = skin({
    across: count * 12,
    along: 16,
    loop: true,
    shape: (u, v) => {
      const a = -u * TAU;
      const up = 1 - Math.abs(v - 0.5) * 2;
      const outer = v < 0.5 ? 1 : -1;
      const tall = pose.high * (0.35 + 0.65 * peak(a) * pose.spike);
      const thick = 0.075 * (1 - up * 0.45) + (up < 0.2 ? (0.2 - up) * 0.9 : 0);
      const r = pose.round + pose.flare * up ** 1.7 + outer * thick;
      return [Math.cos(a) * r, up * tall - 0.05, Math.sin(a) * r];
    },
    coat: (u, v) => tinted(clamp((1 - Math.abs(v - 0.5) * 2 - frothy(u)) * 24, 0, 1)),
  });
  const tips = talls.map((tall, at) => {
    const a = (at / count) * TAU;
    const up = pose.high * (0.35 + 0.65 * tall * pose.spike) + pose.loose * tall;
    const r = pose.round + pose.flare * (1 + pose.loose * 0.9);
    return placed(
      ball(0.05 + 0.05 * tall, () => tinted(at % 3 === 0 ? 1 : 0), 10),
      { at: [Math.cos(a) * r, up, Math.sin(a) * r], size: [1, 1 + pose.loose * 0.4, 1] },
    );
  });
  return joined([wall, ...tips]);
}

export function crowns(seed: number, count = 9): Recipe[] {
  return CROWNS.map((pose) => () => crown(pose, seed, count));
}

interface Spray {
  count: number;
  from: number;
  to: number;
  thick: number;
  rise: number;
  droop?: number;
  coat: (at: number, v: number) => Coat;
}

export function spray(seed: number, spec: Spray): Cast {
  const { count, from, to, thick, rise, droop = 0, coat } = spec;
  const dice = diceOf(seed);
  return joined(
    Array.from({ length: count }, (_, at) => {
      const turn = ((at + dice.between(-0.3, 0.3)) / count) * TAU;
      const long = to * dice.between(0.72, 1);
      const high = rise * dice.between(0.3, 1);
      const bend = dice.between(-0.4, 0.4);
      const spot = (v: number): Point => {
        const r = mix(from, long, v);
        const a = turn + bend * v * v;
        return [Math.cos(a) * r, high * Math.sin(v * 2) - droop * v * v, Math.sin(a) * r];
      };
      return tube(
        spot,
        (v) => thick * Math.sin(clamp(0.1 + v * 0.9, 0, 1) * Math.PI) ** 0.6 + 0.002,
        (_u, v) => coat(at, v),
        5,
        7,
      );
    }),
  );
}

export function cotton(radius: number, seed: number, low = 0xe9e0cf, high = 0xfffdf6): Cast {
  const lump = (x: number, y: number, z: number) =>
    (mottle(x * 1.7 + seed, y * 1.7, z * 1.7) - 0.5) * 0.66 +
    (mottle(x * 4.2, y * 4.2 + seed, z * 4.2) - 0.5) * 0.2;
  const tuft = kneaded(
    ball(1, (_, __, [x, y, z]) => graded(low, high, lump(x, y, z) * 1.5 + 0.7, 0), 18),
    ([x, y, z], [nx, ny, nz]) => {
      const off = lump(x, y, z);
      return [(x + nx * off) * radius, (y * 0.84 + ny * off) * radius, (z + nz * off) * radius];
    },
  );
  const dice = diceOf(seed + 5);
  const fuzz = Array.from({ length: 20 }, () => {
    const from = 3 * Math.floor(dice.next() * (tuft.points.length / 3));
    const [x, y, z] = [tuft.points[from]!, tuft.points[from + 1]!, tuft.points[from + 2]!];
    const [curl, far] = [dice.between(-1, 1), dice.between(1.02, 1.16)];
    return tube(
      (v) => {
        const r = mix(0.96, far, v);
        const sway = Math.sin(v * 3) * 0.34 * radius * curl;
        return [x * r + sway, y * r + 0.1 * radius * v * (1 - v), z * r - sway];
      },
      (v) => radius * (0.016 - v * 0.011),
      () => plain(high, 0),
      3,
      4,
    );
  });
  return joined([
    {
      ...tuft,
      normals: tuft.normals.map((each, at) => each * 0.45 + (tuft.points[at]! / radius) * 0.55),
    },
    ...fuzz,
  ]);
}

export function around(count: number, make: (at: number, turn: number) => Cast): Cast {
  return joined(Array.from({ length: count }, (_, at) => make(at, (at / count) * TAU)));
}

const BATTER = [0xf7dc92, 0xd38a2c] as const;
const crisped = (share: number) => graded(...BATTER, share, 1.1);

export function crumb(size: number, seed: number): Cast {
  return kneaded(
    ball(1, (_, __, [x, y, z]) => crisped(mottle(x * 3 + seed, y * 3, z * 3) * 1.3 - 0.2), 9),
    ([x, y, z], [nx, ny, nz]) => {
      const off = (mottle(x * 2.6 + seed, y * 2.6, z * 2.6) - 0.5) * 0.9;
      return [(x + nx * off) * size, (y * 0.8 + ny * off) * size, (z + nz * off) * size];
    },
  );
}

export function lace(seed: number, from: number, to: number, high: number): Cast {
  const dice = diceOf(seed);
  const threads = around(26, (at, turn) => {
    const long = to * (at % 2 ? dice.between(0.7, 0.86) : dice.between(0.92, 1));
    const wander = dice.between(-0.35, 0.35);
    const phase = dice.next() * TAU;
    return tube(
      (v) => {
        const a = turn + wander * v + Math.sin(v * 9 + phase) * 0.05;
        const r = mix(from, long, v);
        return [
          Math.cos(a) * r,
          high * (0.4 + 0.6 * Math.sin(v * 7 + phase) ** 2),
          Math.sin(a) * r,
        ];
      },
      (v) => 0.024 + 0.034 * Math.sin(v * 13 + phase) ** 2,
      (_, v) => crisped(v * 0.7 + Math.sin(v * 13 + phase) * 0.2),
      5,
      14,
    );
  });
  const beads = Array.from({ length: 44 }, (_, at) => {
    const turn = dice.next() * TAU;
    const r = mix(from, to * 0.97, Math.sqrt(dice.next()));
    return placed(crumb(dice.between(0.028, 0.062), at), {
      at: [Math.cos(turn) * r, high * dice.between(0.4, 1.4), Math.sin(turn) * r],
    });
  });
  return joined([threads, ...beads]);
}

export function flake(seed: number): Cast {
  const dice = diceOf(seed);
  const [curl, twist] = [dice.between(0.5, 1.5), dice.between(-0.9, 0.9)];
  return sheet(
    0.02,
    (u, v) => {
      const a = (v - 0.5) * curl * 2;
      const wide = (u - 0.5) * 0.46 * (0.7 + 0.3 * Math.sin(v * 9 + seed));
      const tip = twist * (v - 0.5);
      return [
        Math.sin(a) / curl,
        (1 - Math.cos(a)) / curl + wide * Math.sin(tip),
        wide * Math.cos(tip) + Math.sin(v * 5 + seed) * 0.04,
      ];
    },
    (u, v) => {
      const grain = Math.sin(u * 23 + Math.sin(v * 5) * 2) * 0.5 + 0.5;
      return graded(0xfbe9d3, 0xc07a5c, grain * 0.4 + Math.abs(u - 0.5) * 0.8, 1.3);
    },
    5,
    8,
  );
}

export function rolling(
  track: Track,
  thick: (v: number) => number,
  coat: (v: number, at: Point) => Coat,
  along = 34,
): Cast {
  return tube(
    (v) => {
      const { x, z } = track(v);
      const r = thick(v);
      return [x, r * 0.72, z];
    },
    (v, angle) => thick(v) * (1 + Math.sin(angle * 3 + v * 11) * 0.06),
    (_, v, at) => coat(v, at),
    12,
    along,
  );
}

export function knob(at: Point, size: number, coat: Coat = RESIN, fine = 10): Cast {
  return placed(
    ball(size, () => coat, fine),
    { at },
  );
}

export function drips(track: Track, count: number, high: number, coat: Coat): Cast {
  return joined(
    Array.from({ length: count }, (_, at) => {
      const v = (at + 0.5) / count;
      const { x, z, ox, oz } = track(v);
      const out = 0.05 + (at % 3) * 0.05;
      return strand(
        [
          [x, high * (0.7 + (at % 2) * 0.3), z],
          [x + ox * out, high * 0.4, z + oz * out],
          [x + ox * out * 1.3, -0.02, z + oz * out * 1.3],
        ],
        (each) => 0.034 - 0.02 * Math.sin(each * Math.PI),
        () => coat,
        6,
        8,
      );
    }),
  );
}

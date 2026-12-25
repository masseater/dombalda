import { Stance } from "#/flock/index.ts";
import { clamp, mix, TAU } from "#/math.ts";
import { kitOf } from "#/heroes/index.ts";
import { cotton, joined, lathe, placed, strand, toasted, tube } from "#/mold/index.ts";
import type { Cast, Coat, Point } from "#/mold/index.ts";
import { held } from "./prop.ts";
import { shifted } from "./repertoire.ts";
import type { Effect, Repertoire, Workshop } from "./repertoire.ts";
import { arc, around, crest, drips, knob, rolling } from "./sculpts.ts";
import type { Recipe } from "./sculpts.ts";

const doughy = (at: Point, brown = 0.1): Coat => {
  const spot: Point = [at[0] * 5, at[1] * 5, at[2] * 5];
  const coat = toasted(spot, brown);
  return { ...coat, shine: 1.5 };
};

function sling(from: number, to: number, radius: number, thick: number, brown: number): Cast {
  const track = arc(from, to, radius);
  return joined([
    rolling(
      track,
      (v) => thick * (0.42 + 0.58 * v ** 1.4) * Math.min(1, v * 12, (1 - v) * 14 + 0.5),
      (_, at) => doughy(at, brown),
    ),
    drips(track, 5, thick * 0.8, doughy([0.3, 0.2, 0.4], 0)),
  ]);
}

function slap(wide: number, way: 1 | -1): Recipe[] {
  const [from, to] = [-wide * way, wide * way];
  return [
    () => sling(from, from * 0.1, 0.74, 0.18, 0.2),
    () => sling(from, to, 0.82, 0.27, 0.3),
    () => sling(from * 0.1, to, 0.88, 0.22, 0.3),
    () =>
      joined(
        [0.2, 0.5, 0.8, 1].map((v, at) => {
          const turn = mix(from, to, v);
          return knob(
            [Math.cos(turn) * 0.9, 0.06, Math.sin(turn) * 0.9],
            0.06 + (at % 2) * 0.03,
            doughy([v, 0, at], 0.2),
            12,
          );
        }),
      ),
  ];
}

const lobes = (seed: number) => (angle: number) =>
  0.93 +
  Math.sin(angle * 5 + seed) * 0.03 +
  Math.sin(angle * 8 + seed * 2.3) * 0.024 +
  Math.sin(angle * 13 + seed) * 0.014;

function puddle(seed: number, high: number, brown: number): Cast {
  return lathe(
    [
      [0, high * 0.9],
      [0.4, high * 0.8],
      [0.72, high * 0.86],
      [0.88, high],
      [0.975, high * 0.74],
      [1, high * 0.2],
      [0.97, -0.04],
    ],
    (_, __, at) => doughy([at[0] * 0.7, 0, at[2] * 0.7], brown),
    72,
    4,
    lobes(seed),
  );
}

function spikes(count: number, from: number, to: number, high: number, seed: number): Cast {
  return around(count, (at, turn) => {
    const a = turn + Math.sin(at * 3 + seed) * 0.2;
    const tall = high * (0.6 + 0.4 * Math.abs(Math.sin(at * 2.3 + seed)));
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return joined([
      strand(
        [
          [c * from, 0.02, s * from],
          [c * mix(from, to, 0.5), tall * 0.62, s * mix(from, to, 0.5)],
          [c * to, tall, s * to],
        ],
        (v) => 0.05 * (1 - v * 0.62),
        (_, __, spot) => doughy(spot, 0),
        7,
        9,
      ),
      knob([c * to, tall, s * to], 0.042, doughy([at, 0, 0], 0.1), 9),
    ]);
  });
}

function strings(seed: number): Cast {
  return around(5, (at, turn) => {
    const a = turn + seed;
    const r = 0.3 + ((at * 7 + seed * 3) % 5) * 0.11;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    return joined([
      strand(
        [
          [x - 0.13, 0.05, z],
          [x - 0.05, 0.24 + (at % 2) * 0.08, z + 0.02],
          [x + 0.05, 0.23 + (at % 2) * 0.09, z + 0.02],
          [x + 0.14, 0.05, z + 0.05],
        ],
        (v) => 0.06 - 0.034 * Math.sin(v * Math.PI),
        (_, __, spot) => doughy(spot, 0),
        7,
        12,
      ),
      knob([x + 0.17, 0.03, z - 0.1], 0.05, doughy([x, 0, z], 0.2), 10),
    ]);
  });
}

function rope(wobble: number): Cast {
  return tube(
    (v) => [
      v,
      Math.sin(v * Math.PI) * -0.3 + Math.sin(v * 9 + wobble) * 0.06,
      Math.sin(v * 7 + wobble) * 0.07,
    ],
    (v) => 0.52 - 0.32 * Math.sin(clamp(v * 1.04, 0, 1) * Math.PI) ** 0.7,
    (_, __, at) => doughy([at[0], at[1] * 0.2, at[2] * 0.2], 0.05),
    12,
    30,
  );
}

function fist(): Cast {
  return joined([
    knob([0.1, 0, 0], 0.72, doughy([0.2, 0.1, 0.2], 0.1), 18),
    ...[-1, 0, 1].map((side) =>
      placed(knob([0, 0, 0], 0.32, doughy([side, 0, 0], 0.2), 12), {
        at: [0.62, 0.12 - Math.abs(side) * 0.16, side * 0.46],
        size: [1.5, 0.9, 0.9],
        turn: [0, -side * 0.3, 0],
      }),
    ),
  ]);
}

function drawn(radius: number): Cast {
  return crest(
    (v) => {
      const a = v * TAU;
      return {
        x: Math.cos(a) * radius,
        z: Math.sin(a) * radius,
        ox: -Math.cos(a),
        oz: -Math.sin(a),
      };
    },
    { high: 0.17, deep: 0.1, claws: Math.round(radius * 22), ends: () => 1 },
    Math.round(30 + radius * 60),
  );
}

function steamed(share: number): Cast {
  const r = mix(0.4, 0.9, share);
  return joined([
    around(13, (at, turn) =>
      placed(cotton(mix(0.17, 0.24, share), at), {
        at: [Math.cos(turn) * r, 0.1 + (at % 3) * 0.1 * share, Math.sin(turn) * r],
      }),
    ),
    around(7, (at, turn) =>
      placed(cotton(0.2, at + 20), {
        at: [Math.cos(turn) * r * 0.5, 0.16 + share * 0.34, Math.sin(turn) * r * 0.5],
      }),
    ),
  ]);
}

export function mochi({ prop, fling, splash, jolt }: Workshop): Repertoire {
  const { attack } = kitOf("mochi");
  const [pat, pound] = attack;
  const swing: Effect = (() => {
    const poses = prop(6, 15, slap(pat!.area!.wide, 1));
    return {
      secs: poses.secs,
      draw: (play) => {
        poses.put(play, { done: play.done });
      },
    };
  })();
  const splat = prop(6, 13, [
    () => joined([puddle(3, 0.16, 0.05), spikes(9, 0.5, 0.8, 0.34, 1)]),
    () => joined([puddle(3, 0.1, 0.05), spikes(11, 0.72, 1, 0.6, 2)]),
    () => joined([puddle(3, 0.09, 0.05), spikes(11, 0.8, 1.04, 0.36, 2)]),
    () => puddle(3, 0.08, 0.05),
    () => puddle(3, 0.05, 0.05),
  ]);
  const pool = prop(4, 5, [
    () => joined([puddle(8, 0.1, 0), strings(0)]),
    () => joined([puddle(8.3, 0.106, 0), strings(1.3)]),
    () => joined([puddle(8.6, 0.1, 0), strings(2.6)]),
  ]);
  const cord = prop(6, 14, [() => rope(0), () => rope(2.2)]);
  const hand = prop(6, 1, [() => fist()]);
  const pull = prop(6, 12, [
    () => drawn(0.94),
    () => drawn(0.76),
    () => drawn(0.58),
    () => drawn(0.42),
  ]);
  const cloud = prop(4, 11, [
    () => steamed(0.1),
    () => steamed(0.55),
    () => steamed(0.85),
    () => steamed(1),
    () => steamed(1),
  ]);
  const star = prop(4, 13, [
    () => spikes(14, 0.3, 0.7, 0.3, 4),
    () => spikes(14, 0.5, 1, 0.42, 4),
    () => spikes(14, 0.72, 1.02, 0.2, 4),
    () => spikes(14, 0.84, 1.02, 0.06, 4),
  ]);
  const stance = new Stance();
  return {
    struck: {
      attack: [
        swing,
        {
          secs: splat.secs,
          start: (play) => {
            const spot = shifted(play, pound!.reach * 0.7);
            jolt(spot.x, spot.z, 0.55);
          },
          draw: (play) => {
            splat.put(play);
          },
        },
      ],
      a: [
        {
          secs: 0,
          start: (play) => {
            fling("dough", 5, {
              ...play,
              y: 1.3,
              wide: 0.6,
              out: [4, 9],
              up: [2, 6],
              size: [0.14, 0.26],
              rest: 0.4,
            });
          },
        },
      ],
    },
    shots: {
      nobi: (play, thrower) => {
        hand.put(play, { size: 1, y: 1.3 });
        if (!thrower) return;
        const dx = play.x - thrower.x;
        const dz = play.z - thrower.z;
        const long = Math.hypot(dx, dz);
        const thin = clamp(1.25 - long * 0.05, 0.6, 1.2);
        stance.at(thrower.x, 1.2, thrower.z).turn(-Math.atan2(dz, dx)).size(long, thin, thin);
        cord.at(play.age, true)?.add(stance.matrix, play.side);
      },
    },
    zones: {
      torimochi: {
        burst: {
          secs: 0,
          start: (play) => {
            splash(play, 1.7, 6);
            jolt(play.x, play.z, 0.3);
            fling("dough", 9, {
              ...play,
              from: 1,
              out: [2, 6],
              up: [3, 7],
              size: [0.14, 0.32],
              rest: 0.8,
            });
          },
        },
        lie: (play) => {
          const grown = clamp((play.age - 0.24) * 6, 0, 1) * clamp(play.left * 6, 0, 1);
          if (grown <= 0) return;
          pool.put(play, {
            loop: true,
            size: play.size * mix(0.4, 1, grown),
            high: play.size * mix(0.3, 1, grown),
            turn: play.seed,
            y: (grown - 1) * 0.2,
          });
        },
      },
      fukure: {
        lie: (play) => {
          pull.put(play, { loop: true, turn: held(play.age) * 1.4 });
        },
        burst: {
          secs: Math.max(cloud.secs, star.secs),
          start: (play) => {
            splash(play, play.size * 0.55, 18);
            jolt(play.x, play.z, 1.3);
            fling("crisp", 22, {
              ...play,
              y: 2.2,
              from: 1.6,
              out: [6, 15],
              up: [5, 13],
              size: [0.3, 0.72],
              rest: 0.9,
              done: 1,
            });
            fling("dough", 14, {
              ...play,
              y: 1.5,
              from: 1,
              out: [4, 11],
              up: [4, 10],
              size: [0.18, 0.4],
              rest: 0.8,
            });
          },
          draw: (play) => {
            star.put(play);
            cloud.put(play, { y: play.age * 2.4 });
          },
        },
      },
    },
  };
}

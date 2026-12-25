import { Vector3 } from "three/webgpu";
import { Stance } from "#/flock/index.ts";
import { clam } from "#/figures/index.ts";
import { clamp, mix, TAU } from "#/math.ts";
import {
  ball,
  graded,
  joined,
  kneaded,
  lathe,
  mottle,
  placed,
  plain,
  RESIN,
  sheet,
  strand,
} from "#/mold/index.ts";
import type { Cast, Coat } from "#/mold/index.ts";
import { held } from "./prop.ts";
import { pulsed } from "./repertoire.ts";
import type { Repertoire, Workshop } from "./repertoire.ts";
import { arc, around, crest, knob } from "./sculpts.ts";

const Z = new Vector3(0, 0, 1);

function clod(): Cast {
  const grain = (share: number) => graded(0x8f6d3b, 0xead29b, share * 1.3 - 0.1, 0.4);
  return joined([
    kneaded(
      ball(0.62, (_, __, [x, y, z]) => grain(mottle(x * 9, y * 9, z * 9)), 18),
      ([x, y, z], [nx, ny, nz]) => {
        const off = (mottle(x * 6, y * 6, z * 6) - 0.5) * 0.3;
        return [x * 1.15 + nx * off, y * 0.85 + ny * off, z + nz * off];
      },
    ),
    ...[0, 1, 2, 3, 4].map((at) =>
      knob(
        [-0.8 - at * 0.26, 0.1 + Math.sin(at * 3) * 0.16, Math.sin(at * 2.1) * 0.26],
        0.2 - at * 0.028,
        grain((at * 0.37) % 1),
        8,
      ),
    ),
  ]);
}

const broth = (foam: number): Coat => ({
  raw: foam > 0.5 ? [1, 0.98, 0.9] : [0.95, 0.68, 0.26],
  done: foam > 0.5 ? [1, 0.98, 0.9] : [0.95, 0.68, 0.26],
  shine: 1.9,
  dyed: foam > 0.5 ? 0 : 0.12,
});

function jetting(high: number, reach: number, fall: number, count: number, thick: number): Cast {
  const jet = (turn: number, tall: number, out: number, width: number) => {
    const [c, z] = [Math.cos(turn), Math.sin(turn)];
    const tip = tall * (1 - fall);
    return joined([
      strand(
        [
          [c * 0.1, -0.06, z * 0.1],
          [c * (0.1 + out * 0.16), tall * 0.62, z * (0.1 + out * 0.16)],
          [c * (0.1 + out * 0.5), tall, z * (0.1 + out * 0.5)],
          [c * (0.1 + out), tip, z * (0.1 + out)],
        ],
        (v) => width * (1 - v * 0.62) * (1 + Math.sin(v * 17 + turn) * 0.1),
        (u, v) => broth(v + Math.sin(u * TAU * 2 + v * 9) * 0.22 - 0.14),
        9,
        18,
      ),
      knob([c * (0.12 + out), tip - 0.03, z * (0.12 + out)], width * 0.62, broth(1), 9),
      knob([c * (0.2 + out * 1.16), tip - 0.2, z * (0.2 + out * 1.16)], width * 0.36, broth(0), 8),
    ]);
  };
  return joined([
    jet(0.4, high * 1.16, 0.06, thick * 1.7),
    around(count, (at, turn) =>
      jet(turn, high * (at % 2 ? 0.78 : 1), reach * (at % 2 ? 1 : 0.62), thick),
    ),
  ]);
}

function simmer(share: number): Cast {
  return joined([
    around(9, (at, turn) =>
      placed(
        ball(0.1 + (at % 3) * 0.04, (_, v) => broth(v), 12),
        {
          at: [Math.cos(turn) * share * 0.6, 0, Math.sin(turn) * share * 0.6],
          size: [1, 0.8, 1],
        },
      ),
    ),
    crest(arc(0, TAU, 0.3 + share * 0.5), { high: 0.1, deep: 0.09, claws: 14, ends: () => 1 }, 60),
  ]);
}

function rim(): Cast {
  return lathe(
    [
      [0.955, -0.04],
      [0.962, 0.06],
      [0.972, 0.098],
      [0.986, 0.112],
      [0.998, 0.1],
      [1, 0.07],
      [0.985, -0.04],
    ],
    (u, v) => {
      if (v < 0.36) return plain(0xa31d12, 2);
      const gold = v > 0.42 && v < 0.62;
      const arabesque = Math.sin(u * TAU * 24) * Math.sin(v * 40) > 0.55 && v > 0.7;
      return plain(gold || arabesque ? 0xd9a63a : 0x15100d, 2);
    },
    128,
    5,
  );
}

function temari(at: number): Cast {
  const inks = [0xd8455f, 0x4f9a3a, 0xf0b32c] as const;
  return ball(
    0.055,
    (u, v) => {
      const a = u * TAU;
      const b = (v - 0.5) * Math.PI;
      const band =
        Math.abs(Math.sin(a * 2 + b * 2)) < 0.24 || Math.abs(Math.sin(a * 2 - b * 2)) < 0.2;
      return plain(band ? inks[(at + (a > Math.PI ? 1 : 0)) % 3]! : 0xfffaee, 1.2);
    },
    22,
  );
}

function clover(): Cast {
  const petal = (turn: number) =>
    placed(
      sheet(
        0.008,
        (u, v) => {
          const wide = Math.sin(clamp(v * 1.04, 0, 1) * Math.PI) ** 0.7 * 0.07;
          return [0.015 + v * 0.15, 0.012 * Math.sin(v * 3), (u - 0.5) * 2 * wide];
        },
        (u, v) => graded(0x2f7d33, 0x93c75a, Math.abs(u - 0.5) < 0.06 ? 1 : v * 0.4, 1.3),
        8,
        9,
      ),
      { turn: [0, turn, 0] },
    );
  return joined([-0.95, 0, 0.95].map(petal));
}

function peelings(): Cast {
  return sheet(
    0.012,
    (u, v) => {
      const a = v * 2.4;
      return [Math.cos(a) * (0.06 + u * 0.03), 0.02 + u * 0.03, Math.sin(a) * (0.06 + u * 0.03)];
    },
    (u) => graded(0xf6c81e, 0xfdf3c4, u, 1.2),
    4,
    14,
  );
}

function fillings(): Cast {
  return around(12, (at, turn) => {
    const r = [0.46, 0.7, 0.86][at % 3]!;
    const kind = at % 4;
    const cast =
      kind === 0 ? temari(at) : kind === 1 ? clover() : kind === 2 ? temari(at + 1) : peelings();
    return placed(cast, {
      at: [Math.cos(turn) * r, kind % 2 ? 0.02 : 0.03, Math.sin(turn) * r],
      turn: [0, at * 1.7, 0],
    });
  });
}

export function hamaguri({ prop, fling, splash, jolt }: Workshop): Repertoire {
  const lump = prop(24, 1, [() => clod()]);
  const heat = prop(6, 9, [
    () => simmer(0.2),
    () => simmer(0.5),
    () => simmer(0.8),
    () => simmer(1),
  ]);
  const jet = prop(6, 13, [
    () => jetting(0.6, 0.2, 0, 7, 0.15),
    () => jetting(1.5, 0.34, 0.06, 9, 0.12),
    () => jetting(1.85, 0.62, 0.28, 10, 0.1),
    () =>
      joined([
        jetting(1.4, 0.82, 0.66, 10, 0.085),
        crest(arc(0, TAU, 0.74), { high: 0.2, deep: 0.1, claws: 14, ends: () => 1 }, 72),
      ]),
    () =>
      joined([
        crest(arc(0, TAU, 0.86), { high: 0.3, deep: 0.12, claws: 16, ends: () => 1 }, 72),
        around(9, (at, turn) =>
          knob([Math.cos(turn) * 0.7, 0.3 + (at % 3) * 0.2, Math.sin(turn) * 0.7], 0.06, RESIN),
        ),
      ]),
    () => crest(arc(0, TAU, 0.92), { high: 0.12, deep: 0.1, claws: 16, ends: () => 1 }, 72),
  ]);
  const fence = prop(48, 1, [() => clam()]);
  const bowl = prop(4, 1, [() => rim()]);
  const relish = prop(4, 1, [() => fillings()]);
  const stance = new Stance();
  return {
    shots: {
      suna: (play) => {
        lump.put(play, { age: 0, size: 1.2, y: 1.2 });
        if (pulsed(play, 0.07))
          fling("sand", 2, { ...play, y: 1.1, out: [0, 1.4], up: [0, 2], size: [0.07, 0.15] });
      },
    },
    worn: {
      b: (play) => {
        const count = 10;
        for (let at = 0; at < count; at++) {
          const turn = (at / count) * TAU;
          const rise =
            clamp(held(play.age, 14) * 7 - (at % 4) * 0.22, 0, 1) * clamp(play.left * 7, 0, 1);
          if (rise <= 0) continue;
          stance
            .at(
              play.x + Math.cos(turn) * play.size * 0.94,
              mix(-2.6, 0.9, rise),
              play.z + Math.sin(turn) * play.size * 0.94,
            )
            .turn(Math.PI - turn)
            .turn(1.3 + Math.sin(at * 2.1) * 0.08, Z)
            .size(1.16, 0.72, 0.98);
          fence.at(0)?.add(stance.matrix, play.side, play.done);
        }
      },
    },
    zones: {
      dashi: {
        lie: (play) => {
          heat.put(play);
        },
        burst: {
          secs: jet.secs,
          start: (play) => {
            splash(play, play.size * 0.6, 10);
            jolt(play.x, play.z, 0.5);
            fling("leaf", 5, {
              ...play,
              y: 4,
              out: [1, 5],
              up: [4, 8],
              size: [0.4, 0.62],
              rest: 1,
            });
          },
          draw: (play) => {
            jet.put(play, { high: play.size * 1.05 });
          },
        },
      },
      tsuyu: {
        rise: {
          secs: 0,
          start: (play) => {
            jolt(play.x, play.z, 0.6);
            splash(play, 3, 12);
          },
        },
        lie: (play) => {
          const up = clamp(held(play.age, 14) * 4, 0, 1) * clamp(play.left * 4, 0, 1);
          const turn = held(play.age, 12);
          bowl.put(play, { age: 0, y: (up - 1) * 1.1, turn: turn * 0.16 });
          relish.put(play, {
            age: 0,
            size: play.size * mix(0.3, 1, up),
            high: play.size,
            y: (up - 1) * 0.8 + Math.sin(turn * 5) * 0.06,
            turn: -turn * 0.75,
          });
        },
      },
    },
  };
}

import { Vector3 } from "three/webgpu";
import { clamp, mix, TAU } from "#/math.ts";
import { Stance } from "#/flock/index.ts";
import { kitOf } from "#/heroes/index.ts";
import { graded, joined, placed, sheet, skin, tube } from "#/mold/index.ts";
import type { Cast } from "#/mold/index.ts";
import { diceOf } from "#/rules/index.ts";
import { leekRing } from "./bits.ts";
import { held } from "./prop.ts";
import type { Play } from "./prop.ts";
import type { Repertoire, Workshop } from "./repertoire.ts";
import { around, cotton } from "./sculpts.ts";

const X = new Vector3(1, 0, 0);
const Z = new Vector3(0, 0, 1);

function core(): Cast {
  return skin({
    across: 24,
    along: 26,
    loop: true,
    shape: (u, v) => {
      const a = u * TAU;
      const end = Math.min(1, Math.min(v, 1 - v) * 9) ** 0.5;
      const r = 0.62 * end;
      return [1.7 - v * 3.8, Math.cos(a) * r, Math.sin(a) * r];
    },
    coat: (u, v) =>
      graded(0xfdfbe6, 0x5f9f3a, v * 1.05 - 0.1 + (Math.sin(u * TAU * 9) > 0.7 ? 0.22 : 0), 1.4),
  });
}

function sheath(): Cast {
  return skin({
    across: 34,
    along: 16,
    shape: (u, v) => {
      const a = (u - 0.5) * TAU * 0.86;
      const r = 0.32 + v * v * 0.3 + Math.sin(a * 5) * 0.02 * v;
      return [Math.cos(a) * r, v * 1.45 - 0.2 - Math.max(0, v - 0.6) ** 2 * 1.2, Math.sin(a) * r];
    },
    coat: (u, v) =>
      graded(0xf8f7e6, 0x6fae45, (v - 0.4) * 2 + (Math.sin(u * 90) > 0.72 ? 0.2 : 0), 1.3),
  });
}

function blades(open: number): Cast {
  return around(8, (at, turn) => {
    const long = at % 2 ? 1 : 0.86;
    return placed(
      sheet(
        0.025,
        (u, v) => {
          const wide = 0.15 * (1 - v ** 3) + 0.01;
          const fold = Math.abs(u - 0.5) * 0.14 * (1 - v);
          const r = mix(0.16, long * open, v);
          return [
            r,
            0.05 + Math.sin(v * Math.PI) * mix(0.75, 0.2, open) + fold,
            (u - 0.5) * 2 * wide + Math.sin(v * 3 + at) * 0.07 * v,
          ];
        },
        (u, v) =>
          graded(0xf4f6da, 0x2f7d33, v * 1.5 - 0.2 + (Math.sin(u * 40) > 0.6 ? 0.14 : 0), 1.3),
        6,
        14,
      ),
      { turn: [0, turn, 0] },
    );
  });
}

function needle(seed: number): Cast {
  const dice = diceOf(seed);
  const [bend, lean] = [dice.between(-0.3, 0.3), dice.between(0.1, 0.3)];
  return tube(
    (v) => [Math.sin(v * 4.2) * lean + bend * v, (v - 0.5) * 2.9, Math.sin(v * 2.6 + seed) * 0.14],
    (v) => 0.1 * Math.sin(clamp(0.1 + v * 0.84, 0, 1) * Math.PI) ** 0.5,
    (_, v) => graded(0xfffff2, 0x8fc04f, v * 1.3 - 0.35, 1.3),
    6,
    14,
  );
}

function litter(count: number, heap: number): Cast {
  const dice = diceOf(31);
  return joined(
    Array.from({ length: count }, (_, at) => {
      const turn = at * 2.4;
      const r = Math.sqrt((at + 0.6) / count) * 0.9;
      const long = dice.between(0.1, 0.2);
      const way = dice.next() * TAU;
      const high = 0.012 + heap * (1 - r) ** 2 * dice.between(0.3, 1);
      return tube(
        (v) => {
          const s = (v - 0.5) * 2 * long;
          const curl = Math.sin(v * 5 + at) * 0.03;
          return [
            Math.cos(turn) * r + Math.cos(way) * s - Math.sin(way) * curl,
            high + Math.sin(v * Math.PI) * 0.02,
            Math.sin(turn) * r + Math.sin(way) * s + Math.cos(way) * curl,
          ];
        },
        (v) => 0.013 * Math.sin(clamp(0.1 + v * 0.84, 0, 1) * Math.PI) ** 0.5,
        (_, v) => graded(0xfffff2, 0x9ccb52, v * 1.2 - 0.3, 1.2),
        5,
        9,
      );
    }),
  );
}

function muzzle(share: number): Cast {
  return around(7, (at, turn) =>
    placed(cotton(0.34 + share * 0.2, at), {
      at: [
        share * 0.9 + (at % 2) * 0.3,
        Math.cos(turn) * (0.45 + share * 0.75),
        Math.sin(turn) * (0.45 + share * 0.75),
      ],
    }),
  );
}

const SPEED = 48;
const HOOPS = [2.4, 5, 7.8, 10.8, 14, 17.4];

export function negi({ prop, fling, splash, jolt }: Workshop): Repertoire {
  const { a } = kitOf("negi");
  const slice = prop(30, 1, [() => leekRing(0.22)]);
  const hoop = prop(30, 1, [() => leekRing(0.12)]);
  const bullet = prop(4, 1, [() => core()]);
  const smoke = prop(6, 12, [
    () => muzzle(0),
    () => muzzle(0.5),
    () => muzzle(0.9),
    () => muzzle(1.25),
  ]);
  const puff = prop(48, 1, [() => cotton(1, 12)]);
  const husk = prop(6, 1, [
    () => joined([sheath(), blades(0.55)]),
    () => joined([sheath(), blades(1)]),
  ]);
  const needles = [1, 2, 5].map((many) => prop(80, 1, [() => needle(many)]));
  const bed = prop(4, 1, [
    () => litter(26, 0),
    () => litter(52, 0.03),
    () => litter(84, 0.08),
    () => litter(116, 0.16),
  ]);
  const stance = new Stance();

  const spin = (play: Play, back: number, size: number) => {
    stance
      .at(play.x - Math.cos(play.face) * back, 1.25, play.z - Math.sin(play.face) * back)
      .turn(-play.face)
      .turn(0.98, X)
      .turn(-held(play.age, 15) * 15 + back)
      .size(size);
    slice.at(0)?.add(stance.matrix, play.side);
  };

  const rain = (play: Play) => {
    const now = held(play.age, 15);
    const loop = 0.66;
    const count = 66;
    for (let at = 0; at < count; at++) {
      const phase = (at * 0.618) % 1;
      const time = (now + 0.3) / loop - phase;
      const round = Math.floor(time);
      const fall = time - round;
      if (round < 0 || play.left < fall * loop * 0.3) continue;
      const seed = at * 12.9898 + round * 78.233;
      const turn = ((Math.sin(seed) * 43758.5453) % 1) * TAU;
      const r = Math.sqrt(Math.abs((Math.sin(seed * 1.7) * 24634.6345) % 1)) * play.size * 0.95;
      const y = fall > 0.4 ? 0.7 - Math.max(0, fall - 0.7) * 7 : 16 * (1 - fall / 0.4) + 0.7;
      stance
        .at(play.x + Math.cos(turn) * r, y, play.z + Math.sin(turn) * r)
        .turn(turn * 3)
        .turn(Math.sin(seed * 3) * 0.42, Z);
      needles[at % needles.length]!.at(0)?.add(stance.matrix, play.side);
    }
  };

  return {
    struck: {
      a: [
        {
          secs: 0.62,
          start: (play) => {
            splash(play, 1.4, 5);
            jolt(play.x, play.z, 0.45);
            fling("leek", 5, {
              ...play,
              y: 1.4,
              wide: 0.9,
              out: [4, 9],
              up: [4, 8],
              size: [0.2, 0.34],
              rest: 0.5,
            });
          },
          draw: (play) => {
            smoke.put({ ...play, x: play.x + Math.cos(play.face) * 1.6 }, { size: 1, y: 1.3 });
            for (const far of HOOPS) {
              const age = play.age - far / SPEED;
              if (age < 0 || age > 0.3 || far > a.reach) continue;
              stance
                .at(play.x + Math.cos(play.face) * far, 1.3, play.z + Math.sin(play.face) * far)
                .turn(-play.face)
                .turn(-Math.PI / 2, Z)
                .size(0.8 + held(age, 14) * 3.4);
              hoop.at(0)?.add(stance.matrix, play.side);
            }
          },
        },
      ],
    },
    shots: {
      wagiri: (play) => {
        spin(play, 0, 0.78);
        if (play.age > 0.05) spin(play, 1.1, 0.52);
        if (play.age > 0.1) spin(play, 1.9, 0.32);
      },
      teppo: (play) => {
        bullet.put(play, { size: 1, y: 1.3 });
        for (let at = 0; at < 6; at++) {
          const back = 2.5 + at * 1.05;
          if (back > play.age * SPEED) break;
          const off = Math.sin(at * 7.3 + Math.floor(play.age * 24)) * 0.4;
          stance.at(
            play.x - Math.cos(play.face) * back - Math.sin(play.face) * off,
            1.3 + at * 0.12,
            play.z - Math.sin(play.face) * back + Math.cos(play.face) * off,
          );
          puff.at(0)?.add(stance.size(0.62 - at * 0.07).matrix, play.side);
        }
      },
    },
    zones: {
      peel: {
        rise: {
          secs: 0,
          start: (play) => {
            splash(play, 1.5, 6);
          },
        },
        lie: (play) => {
          const rise = clamp(Math.min(play.age * 6, play.left * 5), 0.01, 1);
          husk.put(play, {
            age: play.age < 0.12 || play.left < 0.12 ? 0 : 1,
            high: play.size * rise,
            turn: play.seed * 1.7,
          });
        },
      },
      shiraga: {
        lie: (play) => {
          rain(play);
          const share = play.age / Math.max(0.1, play.age + play.left);
          if (play.age > 0.4)
            bed.put(play, { age: Math.min(3.5, share * 4.4), y: -clamp(0.3 - play.left, 0, 1) });
        },
      },
    },
  };
}

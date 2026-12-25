import { Stance } from "#/flock/index.ts";
import { cap } from "#/figures/index.ts";
import { clamp, mix, TAU } from "#/math.ts";
import { graded, joined, lathe, placed, tube } from "#/mold/index.ts";
import type { Cast } from "#/mold/index.ts";
import { held } from "./prop.ts";
import { pulsed } from "./repertoire.ts";
import type { Repertoire, Workshop } from "./repertoire.ts";
import { around, cotton } from "./sculpts.ts";

const [SHADE, LIGHT] = [0xc79f69, 0xf8ead0];

const tuft = (size: number, seed: number) => cotton(size, seed, SHADE, LIGHT);

function cloud(share: number, seed: number): Cast {
  const edge = mix(0.3, 0.74, share);
  const bulk = mix(0.12, 0.26, share);
  return joined([
    around(11, (at, turn) =>
      placed(tuft(bulk * (0.86 + (at % 3) * 0.07), at + seed), {
        at: [Math.cos(turn) * edge, 0.07 + (at % 2) * 0.05, Math.sin(turn) * edge],
      }),
    ),
    around(6, (at, turn) =>
      placed(tuft(bulk * 0.98, at + seed + 30), {
        at: [
          Math.cos(turn + 0.4) * edge * 0.5,
          0.12 + (at % 2) * 0.07 * share,
          Math.sin(turn + 0.4) * edge * 0.5,
        ],
      }),
    ),
  ]);
}

function sprout(): Cast {
  return joined([
    placed(cap(), { at: [0, 1.02, 0], size: [0.46, 0.5, 0.46] }),
    lathe(
      [
        [0.3, -0.9],
        [0.24, 0],
        [0.2, 0.7],
        [0.24, 1.1],
      ],
      (_, v) => graded(0xe9d6b0, 0xfdf3dc, v, 0.7),
      14,
      3,
    ),
  ]);
}

function scent(lift: number): Cast {
  return joined(
    [0, 1, 2].map((at) => {
      const phase = at * 2.1 + lift * 1.3;
      const r = 0.985 - at * 0.075;
      return tube(
        (v) => {
          const turn = v * TAU;
          const far = r + Math.sin(turn * 9 + phase) * 0.014;
          return [
            Math.cos(turn) * far,
            0.045 + at * 0.034 + Math.sin(turn * 7 + phase * 2) * 0.03,
            Math.sin(turn) * far,
          ];
        },
        (v) => 0.013 + 0.009 * Math.sin(v * TAU * 7 + phase) ** 2,
        (_, v) => graded(0x9a5f2c, 0xf0d49a, 0.5 + 0.5 * Math.sin(v * TAU * 7 + phase), 1.2),
        7,
        150,
      );
    }),
  );
}

function gust(share: number): Cast {
  const r = mix(0.3, 0.86, share);
  const size = mix(0.15, 0.13, share);
  return around(20, (at, turn) =>
    placed(tuft(size * (0.8 + (at % 3) * 0.2), at + 60), {
      at: [Math.cos(turn) * r, 0.08 + (at % 2) * 0.1, Math.sin(turn) * r],
    }),
  );
}

export function shiitake({ prop, fling, splash, jolt }: Workshop): Repertoire {
  const spore = prop(48, 1, [() => tuft(0.62, 3)]);
  const bud = prop(6, 6, [
    () => cloud(0, 0),
    () => cloud(0.25, 0),
    () => cloud(0.5, 0),
    () => cloud(0.5, 0),
  ]);
  const fog = prop(6, 4, [() => cloud(1, 0), () => cloud(1, 7)]);
  const sprouts = prop(48, 1, [() => sprout()]);
  const scents = prop(4, 12, [() => scent(0), () => scent(1)]);
  const blow = prop(4, 12, [
    () => gust(0),
    () => gust(0.45),
    () => gust(0.8),
    () => gust(1),
    () => gust(1),
  ]);
  const stance = new Stance();
  return {
    struck: {
      ult: [
        {
          secs: 0.75,
          start: (play) => {
            jolt(play.x, play.z, 1);
            splash(play, 3.4, 14);
            fling("spore", 26, {
              ...play,
              y: 3,
              out: [4, 18],
              up: [5, 12],
              size: [0.14, 0.34],
              rest: 0.7,
            });
          },
          draw: (play) => {
            const now = held(play.age, 14);
            const grown = 1 - (1 - clamp(now / 0.5, 0, 1)) ** 2;
            const sunk = clamp((play.age - 0.58) * 6, 0, 1);
            scents.put(play, {
              loop: true,
              size: play.size * mix(0.12, 1, grown),
              high: play.size * mix(0.4, 1, grown),
              turn: now * 0.9,
              y: -sunk * 1.4,
            });
            blow.put(play, { size: 6, turn: now });
          },
        },
      ],
    },
    shots: {
      houshi: (play) => {
        spore.put(play, { age: 0, size: 1, y: 1.25, turn: held(play.age) * 7 });
        for (const [back, size] of [
          [0.95, 0.6],
          [1.65, 0.36],
        ] as const)
          if (play.age * 22 > back)
            spore.put(
              {
                ...play,
                x: play.x - Math.cos(play.face) * back,
                z: play.z - Math.sin(play.face) * back,
              },
              { age: 0, size, y: 1.3 },
            );
      },
    },
    zones: {
      kumo: {
        lie: (play) => {
          if (play.age < 0.5) {
            bud.put(play);
            return;
          }
          const puffed = clamp((play.age - 0.5) * 8, 0.7, 1) * clamp(play.left * 5, 0, 1);
          fog.put(play, {
            loop: true,
            size: play.size * mix(0.6, 1, puffed),
            high: play.size * puffed * 1.15,
            turn: held(play.age, 8) * 0.5,
            y: (puffed - 1) * 0.6,
          });
          if (pulsed(play, 0.25))
            fling("spore", 2, {
              ...play,
              y: 0.8,
              from: play.size * 0.5,
              out: [0.4, 2.4],
              up: [4, 7],
              size: [0.1, 0.2],
              rest: 0.3,
            });
        },
        burst: {
          secs: 0,
          start: (play) => {
            jolt(play.x, play.z, 0.5);
            fling("spore", 12, {
              ...play,
              y: 1,
              from: 1,
              out: [3, 8],
              up: [4, 9],
              size: [0.14, 0.3],
              rest: 0.5,
            });
          },
        },
      },
      kasa: {
        lie: (play) => {
          const count = 13;
          for (let at = 0; at < count; at++) {
            const turn = (at / count) * TAU + play.seed;
            const rise =
              clamp(held(play.age, 14) * 6 - (at % 5) * 0.2, 0, 1) * clamp(play.left * 6, 0, 1);
            if (rise <= 0) continue;
            const size = 0.8 + (at % 3) * 0.16;
            const nod = Math.sin(held(play.age, 6) * 5 + at) * 0.07;
            stance
              .at(
                play.x + Math.cos(turn) * play.size * 0.9,
                mix(-1.9, 0, rise),
                play.z + Math.sin(turn) * play.size * 0.9,
              )
              .turn(-turn + nod)
              .size(size, size * (1 + nod), size);
            sprouts.at(0)?.add(stance.matrix, play.side, play.done);
          }
        },
      },
    },
  };
}

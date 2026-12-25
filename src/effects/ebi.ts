import { mix, TAU } from "#/math.ts";
import { kitOf } from "#/heroes/index.ts";
import { joined } from "#/mold/index.ts";
import type { Cast } from "#/mold/index.ts";
import { held } from "./prop.ts";
import { pulsed, shifted } from "./repertoire.ts";
import type { Effect, Repertoire, Workshop } from "./repertoire.ts";
import { arc, around, crest, domed, knob, lace, leading } from "./sculpts.ts";
import type { Recipe } from "./sculpts.ts";

const surge = (v: number) => domed(v) * mix(0.66, 1, v);

function scraps(from: number, to: number, radius: number): Cast {
  return joined(
    [0.1, 0.34, 0.52, 0.76, 0.96].map((v, at) => {
      const turn = mix(from, to, v);
      const r = radius + (at % 2) * 0.09;
      return knob(
        [Math.cos(turn) * r, 0.1 + (at % 3) * 0.1, Math.sin(turn) * r],
        0.036 + (at % 2) * 0.018,
      );
    }),
  );
}

function swing(wide: number, way: 1 | -1): Recipe[] {
  const [from, to] = [-wide * way, wide * way];
  return [
    () => crest(arc(from, from * 0.1, 0.62), { high: 0.36, deep: 0.17, curl: 0.6, claws: 4 }, 26),
    () => crest(arc(from, to, 0.7), { high: 0.62, deep: 0.23, claws: 8, ends: surge }, 52),
    () =>
      joined([
        crest(arc(from * 0.2, to, 0.76), { high: 0.46, deep: 0.22, claws: 6, ends: surge }, 38),
        scraps(from, from * 0.1, 0.7),
      ]),
    () => scraps(from, to, 0.86),
  ];
}

function walls(wide: number): Recipe[] {
  const row = (radius: number, high: number) =>
    crest(
      arc(-wide, wide, radius),
      { high, deep: 0.11, claws: Math.round(radius * wide * 14) },
      Math.round(24 + radius * 30),
    );
  return [
    () => row(0.3, 0.17),
    () => joined([row(0.34, 0.12), row(0.58, 0.28)]),
    () => joined([row(0.36, 0.06), row(0.6, 0.18), row(0.87, 0.34)]),
    () => joined([row(0.62, 0.08), row(0.89, 0.24), scraps(-wide, wide, 0.7)]),
    () => joined([row(0.9, 0.1), scraps(-wide, wide, 0.88)]),
  ];
}

function pinwheel(step: number): Cast {
  return around(6, (_, turn) =>
    crest(
      (v) => {
        const a = turn + step * 0.3 + v * 1.1;
        const r = mix(0.5, 0.86, v);
        return { x: Math.cos(a) * r, z: Math.sin(a) * r, ox: Math.cos(a), oz: Math.sin(a) };
      },
      { high: 0.4 + step * 0.06, deep: 0.16, claws: 4, ends: leading },
      22,
    ),
  );
}

export function ebi({ prop, fling, splash, jolt }: Workshop): Repertoire {
  const { attack, a } = kitOf("ebi");
  const [slap, , whip] = attack;
  const wave = (wide: number, way: 1 | -1, heavy = false): Effect => {
    const poses = prop(6, 16, swing(wide, way));
    return {
      secs: poses.secs,
      start: (play) => {
        if (heavy)
          fling("crumb", 9, {
            ...play,
            y: 1,
            wide,
            out: [6, 11],
            up: [3, 6],
            size: [0.12, 0.24],
            rest: 0.5,
          });
      },
      draw: (play) => {
        poses.put(play, { high: play.size * (heavy ? 1.1 : 0.9) });
      },
    };
  };
  const wall = prop(4, 13, walls(a.area!.wide));
  const bloom = prop(4, 13, [
    () => lace(4, 0.1, 0.52, 0.06),
    () => lace(4, 0.14, 0.86, 0.09),
    () => lace(4, 0.2, 1, 0.06),
    () => lace(4, 0.26, 1, 0.035),
    () => lace(4, 0.36, 1, 0.02),
  ]);
  const wheel = prop(2, 12, [() => pinwheel(0), () => pinwheel(1)]);
  return {
    struck: {
      attack: [
        wave(slap!.area!.wide, 1),
        wave(slap!.area!.wide, -1),
        wave(whip!.area!.wide, 1, true),
      ],
      a: [
        {
          secs: wall.secs,
          start: (play) => {
            fling("drop", 16, {
              ...play,
              wide: a.area!.wide,
              from: 1.6,
              out: [5, 11],
              up: [4, 9],
              size: [0.12, 0.3],
            });
          },
          draw: (play) => {
            wall.put(play);
          },
        },
      ],
    },
    worn: {
      ult: (play) => {
        wheel.put(play, { turn: held(play.age) * 8, loop: true });
        if (!pulsed(play, 0.1)) return;
        const back = shifted(play, -play.size * 0.6);
        fling("crumb", 3, { ...back, out: [0.4, 3], up: [3, 6], size: [0.14, 0.32], rest: 1.3 });
        fling("drop", 3, { ...play, from: 2, out: [4, 7], up: [4, 8], size: [0.12, 0.26] });
      },
    },
    zones: {
      slam: {
        burst: {
          secs: bloom.secs,
          start: (play) => {
            splash(play, play.size * 0.62, 12);
            jolt(play.x, play.z, 0.7);
            fling("crumb", 14, {
              ...play,
              from: 0.8,
              out: [2, 6],
              up: [6, 11],
              size: [0.14, 0.3],
              rest: 0.9,
            });
          },
          draw: (play) => {
            bloom.put(play, { high: play.size * 1.6, turn: (play.seed * TAU) / 7 });
          },
        },
      },
    },
  };
}

import { clamp, mix } from "#/math.ts";
import { kitOf } from "#/heroes/index.ts";
import { joined, marbled, sheet } from "#/mold/index.ts";
import type { Cast } from "#/mold/index.ts";
import { held } from "./prop.ts";
import type { Effect, Repertoire, Workshop } from "./repertoire.ts";
import { around, leading } from "./sculpts.ts";
import type { Recipe } from "./sculpts.ts";

function ribbon(from: number, to: number, radius: number, high: number, phase: number): Cast {
  return sheet(
    0.045,
    (u, v) => {
      const turn = mix(from, to, v);
      const grow = leading(v);
      const fold = Math.sin(v * 15 + phase);
      const r = radius + (u - 0.5) * 0.52 * grow + fold * 0.05;
      const y = 0.05 + high * grow * (0.25 + u * 0.75) + fold * 0.05 * grow;
      return [Math.cos(turn) * r, y, Math.sin(turn) * r];
    },
    (u, v) => marbled(u, v * 2),
    8,
    38,
  );
}

function whip(wide: number, way: 1 | -1): Recipe[] {
  const [from, to] = [-wide * way, wide * way];
  return [
    () => ribbon(from, from * 0.1, 0.68, 0.42, 0),
    () => ribbon(from, to, 0.78, 0.68, 1.5),
    () => ribbon(from * 0.2, to, 0.84, 0.5, 3),
    () => ribbon(to * 0.4, to, 0.9, 0.2, 4),
  ];
}

function blade(long: number, share: number, high: number, phase: number): Cast {
  return sheet(
    0.16,
    (u, v) => {
      const x = mix(0.5, long * share, v);
      const wave = Math.sin(v * 8 + phase) * 0.22 * (0.3 + v);
      return [x, 0.1 + u * high * (1 - v ** 2.4) + 0.5 * (1 - v), wave + (u - 0.5) * 0.3];
    },
    (u, v) => marbled(u, v * 1.6),
    10,
    30,
  );
}

function swish(long: number, wide: number, phase: number): Cast {
  return sheet(
    0.16,
    (u, v) => {
      const taper = Math.min(1, Math.min(v, 1 - v) * 5) ** 0.5;
      const side = (u - 0.5) * 2 * wide * 0.96 * mix(0.55, 1, taper);
      const roll = Math.sin(v * 12.5 - phase);
      return [
        v * long,
        0.52 + roll * 0.46 * taper + Math.sin(u * 5 + v * 9) * 0.1,
        side + Math.sin(v * 7 - phase) * 0.12,
      ];
    },
    (u, v) => marbled(u, v * 2.6),
    12,
    54,
  );
}

function thrown(phase: number): Cast {
  return sheet(
    0.12,
    (u, v) => [
      (v - 0.5) * 2.5,
      Math.sin(v * 6 + phase) * 0.3 + Math.sin(u * 4 + phase) * 0.14,
      (u - 0.5) * 1.8 * (0.8 + 0.2 * Math.sin(v * 5)),
    ],
    (u, v) => marbled(u, v),
    10,
    18,
  );
}

function rose(open: number): Cast {
  const petal = (turn: number, inner: number, reach: number, high: number, sway: number) =>
    sheet(
      0.022,
      (u, v) => {
        const a = turn + (u - 0.5) * 1.05 * (0.55 + v * 0.45) + v * sway;
        const r = mix(inner, reach, v ** 0.8) + Math.sin(u * 9) * 0.02 * v;
        const y = high * Math.sin(v * 2.1) + Math.sin(u * 11 + turn) * 0.025 * v;
        return [Math.cos(a) * r, y + 0.02, Math.sin(a) * r];
      },
      (u, v) => marbled(1 - v * 0.94, u * 1.3 + turn),
      14,
      10,
    );
  return joined([
    around(7, (_, turn) => petal(turn, 0.34, mix(0.52, 1, open), mix(0.62, 0.26, open), 0.35)),
    around(6, (_, turn) =>
      petal(turn + 0.5, 0.2, mix(0.36, 0.76, open), mix(0.78, 0.46, open), 0.5),
    ),
    around(4, (_, turn) =>
      petal(turn + 0.2, 0.08, mix(0.2, 0.44, open), mix(0.86, 0.66, open), 0.7),
    ),
  ]);
}

export function gyu({ prop, fling, splash, jolt }: Workshop): Repertoire {
  const { attack, a } = kitOf("gyu");
  const [flap, , slice] = attack;
  const lash = (way: 1 | -1): Effect => {
    const poses = prop(6, 17, whip(flap!.area!.wide, way));
    return {
      secs: poses.secs,
      draw: (play) => {
        poses.put(play, { done: play.done });
      },
    };
  };
  const reach = slice!.area!.size;
  const sword = prop(6, 16, [
    () => blade(reach, 0.55, 1.3, 0),
    () => blade(reach, 1, 1.7, 1),
    () => blade(reach, 1, 1.4, 2.4),
    () => blade(reach, 0.98, 0.5, 4),
  ]);
  const lane = a.area!;
  const phases = [0, 1.4, 2.8, 4.2, 5.4].map((phase) => () => swish(lane.size, lane.wide, phase));
  const cloth = prop(4, 13, phases);
  const slab = prop(6, 12, [() => thrown(0), () => thrown(1.6), () => thrown(3.1)]);
  const bloom = prop(4, 1, [() => rose(0), () => rose(0.45), () => rose(0.8), () => rose(1)]);
  return {
    struck: {
      attack: [
        lash(1),
        lash(-1),
        {
          secs: sword.secs,
          draw: (play) => {
            sword.put(play, { size: 1, done: play.done });
          },
        },
      ],
    },
    shots: {
      hira: (play) => {
        slab.put(play, { size: 1, y: 1.3, done: play.done, loop: true });
      },
    },
    zones: {
      shabu: {
        rise: {
          secs: 0.62,
          draw: (play) => {
            const sink = clamp((play.age - 0.42) * 5, 0, 1);
            cloth.put(play, {
              size: 1,
              high: clamp(play.age * 9, 0.3, 1),
              y: -sink * 0.9,
              done: clamp((play.age - 0.08) * 2.6, 0, 1),
              loop: true,
            });
          },
        },
        burst: {
          secs: 0,
          start: (play) => {
            jolt(play.x, play.z, 0.3);
            fling("drop", 14, {
              ...play,
              x: play.x + Math.cos(play.face) * lane.size * 0.6,
              z: play.z + Math.sin(play.face) * lane.size * 0.6,
              out: [2, 7],
              up: [4, 8],
              size: [0.12, 0.26],
            });
          },
        },
      },
      shimofuri: {
        burst: {
          secs: 0,
          start: (play) => {
            splash(play, play.size * 0.5, 10);
            jolt(play.x, play.z, 0.5);
          },
        },
        lie: (play) => {
          const cut = held(play.age, 11);
          const beat = (play.age / 0.18) % 1;
          const open =
            play.age < 0.24 ? play.age / 0.24 : play.left < 0.12 ? 3 : beat < 0.5 ? 3 : 2;
          bloom.put(play, {
            age: open,
            high: play.size * 0.9,
            turn: cut * 7,
            done: clamp(play.age / 1.1, 0, 1),
          });
          if (
            play.age > 0.24 &&
            Math.floor(play.age / 0.18) !== Math.floor((play.age - play.step) / 0.18)
          )
            fling("shred", 3, {
              ...play,
              y: 1,
              from: 1.4,
              out: [4, 9],
              up: [4, 9],
              size: [0.2, 0.42],
              rest: 0.5,
              done: 0.6,
            });
        },
      },
    },
  };
}

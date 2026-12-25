import { carapace, crust, pincer } from "#/figures/index.ts";
import { clamp, mix } from "#/math.ts";
import { kitOf } from "#/heroes/index.ts";
import { joined, kneaded, placed, strand } from "#/mold/index.ts";
import type { Cast, Point } from "#/mold/index.ts";
import { shifted } from "./repertoire.ts";
import type { Effect, Repertoire, Workshop } from "./repertoire.ts";
import { arc, crest } from "./sculpts.ts";
import type { Recipe } from "./sculpts.ts";

function rake(from: number, to: number, high: number): Cast {
  const nail = (radius: number, deep: number) =>
    crest(
      arc(from, to, radius, radius + 0.05),
      {
        high,
        deep,
        curl: 0.7,
        claws: 0,
        ends: (v) => Math.sin(clamp(v * 0.94 + 0.03, 0, 1) * Math.PI) ** 1.1 * mix(0.5, 1, v),
        coat: (u, v, lip) => crust([u * 2, v * 3, radius], clamp(1.1 - lip * 1.3, 0, 1)),
      },
      34,
    );
  return joined([nail(0.6, 0.15), nail(0.86, 0.19)]);
}

function scratch(wide: number, way: 1 | -1): Recipe[] {
  const [from, to] = [-wide * way, wide * way];
  return [
    () => rake(from, from * 0.05, 0.36),
    () => rake(from, to, 0.6),
    () => rake(from * 0.1, to, 0.44),
    () => rake(to * 0.45, to, 0.18),
  ];
}

function jaws(gap: number, long: number, wide: number): Cast {
  const jaw = (way: 1 | -1) =>
    placed(placed(pincer(way), { at: [-2.12, -0.2, -0.42] }), {
      turn: [0, -way * gap, 0],
      size: [long / 1.12, long / 1.5, (wide * 2) / 0.9],
      at: [0, 0.5, 0],
    });
  return joined([jaw(1), jaw(-1)]);
}

function limb(reach: number, gap: number): Cast {
  const joint = (from: Point, to: Point, thick: number) =>
    strand(
      [from, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + 0.24, (from[2] + to[2]) / 2], to],
      (v) => thick * (0.74 + 0.34 * Math.sin(v * Math.PI)),
      (_, v, at) => crust(at, clamp(Math.abs(v - 0.5) * 2.6 - 0.9, 0, 0.8)),
      12,
      14,
    );
  const hand = reach - 2.3;
  return joined([
    joint([0.7, 1, 0], [mix(0.7, hand, 0.5), 1.5, 0.3], 0.4),
    joint([mix(0.7, hand, 0.5), 1.5, 0.3], [hand + 0.15, 1.05, 0], 0.46),
    placed(jaws(gap, 2.4, 1.05), { at: [hand, 0.5, 0] }),
  ]);
}

export function kani({ prop, fling, splash, jolt }: Workshop): Repertoire {
  const { attack, a, b } = kitOf("kani");
  const [claw, , pinch] = attack;
  const tear = (way: 1 | -1): Effect => {
    const poses = prop(6, 15, scratch(claw!.area!.wide, way));
    return {
      secs: poses.secs,
      draw: (play) => {
        poses.put(play, { done: play.done });
      },
    };
  };
  const bite = pinch!.area!;
  const chomp = prop(6, 13, [
    () => jaws(0.34, bite.size, bite.wide),
    () => jaws(0, bite.size, bite.wide),
    () => jaws(0.03, bite.size, bite.wide),
    () => jaws(0.06, bite.size, bite.wide),
  ]);
  const grab = a.area!;
  const reel = prop(6, 13, [
    () => limb(grab.size, 0.36),
    () => limb(grab.size, 0),
    () => limb(grab.size * 0.9, 0),
    () => limb(grab.size * 0.74, 0),
    () => limb(grab.size * 0.6, 0.02),
  ]);
  const shell = prop(4, 1, [
    () =>
      kneaded(
        placed(carapace(), { at: [0, -0.34, 0], size: [0.87, 0.72, 0.63] }),
        ([x, y, z], [nx, ny, nz]) => {
          const seam = Math.exp(-(((Math.abs(z) - 0.3 - Math.abs(x) * 0.5) / 0.07) ** 2)) * 0.05;
          const off = y > 0.3 ? (Math.sin(x * 7) * Math.sin(z * 7) - 0.4) * 0.018 - seam : 0;
          return [x + nx * off, y + ny * off, z + nz * off];
        },
      ),
  ]);
  const ring = prop(4, 12, [
    () => crest(arc(0, Math.PI * 2, 0.98), { high: 0.3, deep: 0.12, claws: 22, ends: () => 1 }, 96),
    () =>
      crest(arc(0, Math.PI * 2, 1.06), { high: 0.36, deep: 0.13, claws: 22, ends: () => 1 }, 96),
    () =>
      crest(arc(0, Math.PI * 2, 1.14), { high: 0.22, deep: 0.12, claws: 22, ends: () => 1 }, 96),
    () => crest(arc(0, Math.PI * 2, 1.2), { high: 0.08, deep: 0.1, claws: 22, ends: () => 1 }, 96),
  ]);
  return {
    struck: {
      attack: [
        tear(1),
        tear(-1),
        {
          secs: chomp.secs,
          start: (play) => {
            const end = shifted(play, bite.size * 0.8);
            jolt(end.x, end.z, 0.35);
          },
          draw: (play) => {
            chomp.put(play, { size: 1, done: play.done, y: -clamp((play.age - 0.2) * 9, 0, 1) });
          },
        },
      ],
      a: [
        {
          secs: reel.secs,
          start: (play) => {
            const end = shifted(play, grab.size * 0.85);
            splash(end, 1.4, 6);
            jolt(end.x, end.z, 0.6);
          },
          draw: (play) => {
            reel.put(play, { size: 1, done: play.done });
          },
        },
      ],
      b: [
        {
          secs: 0,
          start: (play) => {
            for (let far = 0; far < b.reach; far += 0.75)
              fling("bubble", 3, {
                ...shifted(play, far),
                from: 0.3,
                out: [0.2, 1.4],
                up: [1.4, 4.4],
                size: [0.14, 0.42],
                rest: 0.5 + far * 0.08,
              });
          },
        },
      ],
    },
    zones: {
      koura: {
        lie: (play) => {
          const fall = clamp(play.age / 0.5, 0, 1) ** 2.2;
          shell.put(play, { age: 0, y: mix(17, 0.2, fall), done: 1, turn: (1 - fall) * 0.9 });
        },
        burst: {
          secs: 0.85,
          start: (play) => {
            splash(play, play.size * 0.92, 24);
            jolt(play.x, play.z, 1.5);
            fling("miso", 20, {
              ...play,
              y: 1.4,
              from: play.size * 0.8,
              out: [3, 11],
              up: [5, 11],
              size: [0.2, 0.5],
              rest: 1,
            });
          },
          draw: (play) => {
            ring.put(play);
            const bounce = Math.max(0, Math.sin(play.age * 13)) * Math.exp(-play.age * 9) * 1.6;
            const sunk = clamp((play.age - 0.44) * 2.6, 0, 1) ** 2;
            shell.put(play, { age: 0, y: bounce - sunk * play.size * 1.2, done: 1 });
          },
        },
      },
    },
  };
}

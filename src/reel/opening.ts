import { AKA, SHIRO, TICKS } from "#/rules/index.ts";
import type { HeroId, Side, Slot } from "#/rules/index.ts";
import type { Shot } from "#/stage/index.ts";
import { EAST, faceOf, swung, wayOf } from "./cut.ts";
import type { Cut } from "./cut.ts";
import { lit } from "./lamp.ts";
import type { Drama } from "./rehearsal.ts";
import { onset } from "./score.ts";
import type { Score } from "./score.ts";

const CREWS: readonly (readonly HeroId[])[] = [
  ["negi", "ebi", "tofu"],
  ["shiitake", "kani", "gyu"],
];

type Part = Drama["parts"][number];
type Line = NonNullable<Part["lines"]>[number];

function crew(side: Side, back: number, aside: number, more: Partial<Part>): Part[] {
  const way = wayOf(side);
  return CREWS[side]!.map((hero, at) => ({
    hero,
    side,
    x: way * (Math.abs(at - 1) * 2.4 - back),
    z: (at - 1) * 4.2 + way * aside,
    face: faceOf(side),
    done: 90,
    level: 6,
    ...more,
  }));
}

export function shore(side: Side): Drama {
  return { seed: 2, parts: [{ hero: "tofu", side, x: wayOf(side) * -50, z: 10 }] };
}

function stand(from: number, to: number, side: Side): Cut {
  const way = wayOf(side);
  const key = { x: way * -14.5, y: 1.9, z: way * 3, pitch: 0.05, fov: 30 };
  return {
    name: side === AKA ? "stand-aka" : "stand-shiro",
    from,
    to,
    land: { tick: 60, at: from },
    drama: { seed: 2, parts: crew(side, 16, 3, {}) },
    track: {
      keys: [
        { ...key, at: from, far: 19, turn: swung(side, -EAST - 0.05) },
        { ...key, at: to, far: 15.5, turn: swung(side, -EAST + 0.05) },
      ],
    },
  };
}

function charge(from: number, to: number, side: Side): Cut {
  const way = wayOf(side);
  const key = { x: way * 1.2, y: 1.7, z: 0, pitch: 0.09, fov: 34 };
  return {
    name: side === AKA ? "charge-aka" : "charge-shiro",
    from,
    to,
    land: { tick: 24, at: from },
    drama: {
      seed: 4,
      parts: crew(side, 30, 0, { lines: [{ at: 1, until: 600, move: [way, 0] }] }),
    },
    track: {
      on: { hero: 1 },
      keys: [
        { ...key, at: from, far: 11, turn: swung(side, 0.5 - EAST) },
        { ...key, at: to, far: 14.5, turn: swung(side, 0.15 - EAST) },
      ],
    },
  };
}

const WARM = TICKS;

function melee(): Drama {
  const on = (secs: number) => WARM + Math.round(secs * TICKS);
  const run = (way: number, until: number): Line => ({ at: 1, until: on(until), move: [way, 0] });
  const use = (slot: Slot, secs: number, x: number, z: number, hold = 0.15): Line => ({
    at: on(secs),
    until: on(secs + hold),
    toward: [x, z],
    press: [slot],
  });
  const part = (hero: HeroId, side: Side, x: number, z: number, lines: readonly Line[]): Part => ({
    hero,
    side,
    x,
    z,
    lines,
    face: faceOf(side),
    done: 84,
    level: 8,
  });
  return {
    seed: 4,
    parts: [
      part("ebi", AKA, -17, 0, [
        run(1, 0.1),
        use("b", 0.12, 1.5, 0),
        use("attack", 0.8, 4, 0, 1),
        use("a", 2.9, 4, 0),
      ]),
      part("negi", AKA, -20, -4.6, [
        run(1, 0.5),
        use("a", 0.75, 8, -1.5),
        use("attack", 1.6, 5, -1, 2),
      ]),
      part("tofu", AKA, -18.5, 4.4, [
        run(1, 0.35),
        use("b", 0.4, 6, 4),
        use("attack", 1.3, 4, 3.5, 1.2),
      ]),
      part("kani", SHIRO, 17, 0, [
        run(-1, 0.45),
        use("attack", 0.7, -3, 0, 0.8),
        use("a", 1.75, -2, 0),
        { at: on(2.1), until: on(3), move: [-0.6, 0.8] },
      ]),
      part("shiitake", SHIRO, 20, -4.6, [run(-1, 0.4), use("a", 1.2, -4, -3), use("b", 3, 2, 0)]),
      part("gyu", SHIRO, 18.5, 4.4, [
        run(-1, 0.3),
        use("b", 1.9, -2, 4),
        use("a", 2.7, -4, 3.4),
        use("attack", 3, -3, 3, 1),
      ]),
    ],
  };
}

const CORNERS: readonly (readonly [Shot, Shot])[] = [
  [
    { x: 0, y: 2, z: 1, far: 19, pitch: 0.12, turn: -0.12, fov: 34 },
    { x: 0.5, y: 1.8, z: 1, far: 14, pitch: 0.12, turn: 0.05, fov: 34 },
  ],
  [
    { x: -4, y: 2, z: -2.5, far: 13, pitch: 0.16, turn: 1.25, fov: 34 },
    { x: -2, y: 2, z: -2, far: 13, pitch: 0.16, turn: 1.1, fov: 34 },
  ],
  [
    { x: 0, y: 1.9, z: 0.5, far: 15, pitch: 0.16, turn: -0.75, fov: 34 },
    { x: -0.5, y: 1.9, z: 1, far: 13.5, pitch: 0.14, turn: -0.5, fov: 34 },
  ],
  [
    { x: 0, y: 1, z: 0, far: 17, pitch: 0.34, turn: 0.45, fov: 34 },
    { x: 0, y: 1, z: 0, far: 21, pitch: 0.4, turn: 0.25, fov: 34 },
  ],
];

function clashes(from: number, to: number): Cut[] {
  const each = (to - from) / CORNERS.length;
  return CORNERS.map(([start, end], at): Cut => {
    const began = from + at * each;
    return {
      name: `clash-${at.toString()}`,
      from: began,
      to: began + each,
      land: { tick: WARM + Math.round(at * each * TICKS), at: began },
      drama: melee(),
      track: {
        keys: [
          { ...start, at: began },
          { ...end, at: began + each },
        ],
      },
    };
  });
}

function plucked(score: Score): Cut {
  const rush = onset(score, "rush");
  const snap = onset(score, "snap");
  const title = onset(score, "title");
  const close = { x: -4, z: 2, fov: 34 };
  const wide = { x: 0, y: 24, z: 0, turn: 0, fov: 34 };
  return {
    name: "plucked",
    from: rush,
    to: onset(score, "hero"),
    land: { tick: 60 + 180, at: snap },
    drama: {
      seed: 7,
      hashi: 60,
      soup: [{ side: AKA, x: -4, z: 2, size: 12 }],
      parts: [
        { hero: "ebi", side: AKA, x: -4, z: 2, face: 0, done: 45, level: 8, price: 2400 },
        { hero: "kani", side: SHIRO, x: 14, z: -4, face: Math.PI, done: 60, level: 6 },
      ],
    },
    gears: [
      { at: snap - 0.3, speed: 1 },
      { at: snap, speed: 0.3 },
      { at: snap + 0.35, speed: 0.3 },
      { at: snap + 0.7, speed: 1.2 },
    ],
    track: {
      keys: [
        { ...close, at: rush, y: 1.5, far: 11, pitch: 0.12, turn: 0.75 },
        { ...close, at: snap, y: 1.8, far: 10, pitch: 0.1, turn: 0.55 },
        { ...close, at: snap + 0.7, y: 2.4, far: 12, pitch: 0.07, turn: 0.48 },
        { ...close, at: snap + 1.1, y: 7.5, far: 30, pitch: 0.05, turn: 0.4 },
        { ...wide, at: onset(score, "bell"), x: -2, far: 120, pitch: 0.1, turn: 0.25 },
        { ...wide, at: title, far: 380, pitch: 0.14 },
        { ...wide, at: onset(score, "hero"), far: 405, pitch: 0.13 },
      ],
    },
    captions: [{ kind: "sign", at: title, x: 0.5, y: 0.3, size: 0.24, tilt: -1 }],
  };
}

export function opening(score: Score): Cut[] {
  const [first, second, third] = score.bars as [number, number, number];
  const red = onset(score, "charge");
  const white = red + third - second;
  const clash = onset(score, "charge", 1);
  return [
    { ...stand(first, second, AKA), lamp: lit(first, (second - first) / 4) },
    stand(second, red, SHIRO),
    charge(red, white, AKA),
    charge(white, clash, SHIRO),
    ...clashes(clash, onset(score, "rush")),
    plucked(score),
  ];
}

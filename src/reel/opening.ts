import { AKA, SHIRO } from "#/rules/index.ts";
import type { HeroId, Side } from "#/rules/index.ts";
import { EAST, faceOf, swung, wayOf } from "./cut.ts";
import type { Cut } from "./cut.ts";
import { lit } from "./lamp.ts";
import { MOMENTS } from "./moments.ts";
import type { Drama } from "./rehearsal.ts";
import { onset } from "./score.ts";
import type { Score } from "./score.ts";

export function shore(side: Side): Drama {
  return { seed: 2, parts: [{ hero: "tofu", side, x: wayOf(side) * -50, z: 10 }] };
}

function glide(from: number, to: number, side: Side): Cut {
  const way = wayOf(side);
  const key = { y: 1.1, z: way * 3, far: 9, pitch: 0.07, fov: 32 };
  return {
    name: side === AKA ? "shore-aka" : "shore-shiro",
    from,
    to,
    land: { tick: 60, at: from },
    drama: shore(side),
    track: {
      keys: [
        { ...key, at: from, x: way * -17, turn: swung(side, EAST - 0.16) },
        { ...key, at: to, x: way * -13, turn: swung(side, EAST - 0.04) },
      ],
    },
  };
}

function charge(from: number, to: number, side: Side, heroes: readonly HeroId[]): Cut {
  const way = wayOf(side);
  const key = { x: way * 1.2, y: 1.7, z: 0, pitch: 0.09, fov: 34 };
  return {
    name: side === AKA ? "charge-aka" : "charge-shiro",
    from,
    to,
    land: { tick: 24, at: from },
    drama: {
      seed: 4,
      parts: heroes.map((hero, at) => ({
        hero,
        side,
        x: way * (-30 + Math.abs(at - 1) * 2.4),
        z: (at - 1) * 4.2,
        face: faceOf(side),
        done: 90,
        level: 6,
        lines: [{ at: 1, until: 600, move: [way, 0] as const }],
      })),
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

const TURNS = [0.5, -0.4, 0.2, -0.7];

function clashes(from: number, to: number): Cut[] {
  const each = (to - from) / MOMENTS.clashes.length;
  return MOMENTS.clashes.map(({ match, tick, x, z }, at): Cut => {
    const began = from + at * each;
    const turn = TURNS[at]!;
    const key = { x, y: 1.6, z, pitch: 0.34, fov: 34 };
    return {
      name: `clash-${at.toString()}`,
      from: began,
      to: began + each,
      land: { tick, at: began + each / 2 },
      match,
      track: {
        keys: [
          { ...key, at: began, far: 15, turn },
          { ...key, at: began + each, far: 12.5, turn: turn * 0.7 },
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
      { at: snap + 0.5, speed: 0.3 },
      { at: snap + 1, speed: 1 },
    ],
    track: {
      keys: [
        { ...close, at: rush, y: 1.5, far: 11, pitch: 0.12, turn: 0.75 },
        { ...close, at: snap, y: 2.6, far: 13, pitch: 0.1, turn: 0.55 },
        { ...close, at: snap + 0.9, y: 8, far: 26, pitch: 0.08, turn: 0.4 },
        { ...wide, at: onset(score, "bell"), y: 18, far: 210, pitch: 0.2, turn: 0.12 },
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
    { ...glide(first, second, AKA), lamp: lit(first, (second - first) / 4) },
    glide(second, red, SHIRO),
    charge(red, white, AKA, ["negi", "ebi", "tofu"]),
    charge(white, clash, SHIRO, ["shiitake", "kani", "gyu"]),
    ...clashes(clash, onset(score, "rush")),
    plucked(score),
  ];
}

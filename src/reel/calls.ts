import { AKA, SHIRO, TICKS } from "#/rules/index.ts";
import type { Caption } from "./captions.ts";
import type { Cut } from "./cut.ts";
import { MOMENTS } from "./moments.ts";
import { tickOf } from "./rehearsal.ts";
import type { Drama } from "./rehearsal.ts";
import { onset } from "./score.ts";
import type { Score } from "./score.ts";

const LAPSE = 26;

function shout(words: string, at: number, tag: { price?: number; until?: number } = {}): Caption {
  return { kind: "strip", words, at, x: 0.13, y: 0.42, size: 0.15, tilt: -2, ...tag };
}

function dye(from: number, to: number): Cut {
  const { match, tick } = MOMENTS.dye;
  const key = { x: 0, y: 0, z: 0, far: 126, pitch: 1.35, fov: 50, right: 0.06 };
  return {
    name: "dye",
    from,
    to,
    land: { tick, at: from },
    match,
    gears: [
      { at: from + 0.2, speed: 6 },
      { at: from + 0.6, speed: LAPSE },
      { at: to, speed: LAPSE },
    ],
    track: {
      keys: [
        { ...key, at: from, turn: 0.06 },
        { ...key, at: to, turn: -0.06 },
      ],
    },
    captions: [shout("染めろ", from)],
  };
}

function boiled(ripe: number): Drama {
  return {
    seed: 9,
    soup: [{ side: AKA, x: 0, z: 0, size: 26 }],
    parts: [
      {
        hero: "ebi",
        side: AKA,
        x: 0,
        z: 0,
        face: 1.2,
        done: 0,
        level: 8,
        lines: [
          { at: ripe + 8, until: ripe + 40, toward: [2, 14], press: ["ult"] },
          { at: ripe + 8, until: ripe + 90, move: [0.1, 1] },
        ],
      },
      { hero: "mochi", side: SHIRO, x: 30, z: -20, face: Math.PI },
    ],
  };
}

function cook(from: number, to: number): Cut {
  const ripe = tickOf(boiled(Infinity), (cue) => cue.kind === "done" && cue.done === "prime");
  const peak = from + 2;
  const rush = (ripe - 20) / TICKS / (peak - from);
  const key = { x: 0, y: 1.5, z: 0, pitch: 0.2, fov: 32, right: 0.08 };
  return {
    name: "cook",
    from,
    to,
    land: { tick: ripe, at: peak },
    drama: boiled(ripe),
    gears: [
      { at: peak - 0.3, speed: rush },
      { at: peak, speed: 1 },
    ],
    track: {
      keys: [
        { ...key, at: from, far: 9, turn: -0.75 },
        { ...key, at: peak, far: 7.6, turn: -0.2 },
        { ...key, at: to, far: 15, turn: -0.05 },
      ],
    },
    captions: [shout("煮えろ", from)],
  };
}

function hunted(from: number, chase: number, snap: number, to: number): Cut[] {
  const { match, tick } = MOMENTS.lift;
  const { was, now } = MOMENTS.price;
  const rise = from + 1;
  const prey = { hero: match.you };
  const key = { x: 0, y: 2.4, z: 0, fov: 34 };
  return [
    {
      name: "price",
      from,
      to: chase,
      land: { tick: MOMENTS.price.tick, at: rise },
      match,
      hud: "tags",
      track: {
        on: prey,
        keys: [
          { ...key, at: from, far: 19, pitch: 0.4, turn: 0.75, right: 0.06 },
          { ...key, at: chase, far: 13, pitch: 0.3, turn: 0.45, right: 0.06 },
        ],
      },
      captions: [
        shout("ねらわれろ", from, { price: was, until: rise }),
        shout("ねらわれろ", rise, { price: now }),
      ],
    },
    {
      name: "chase",
      from: chase,
      to,
      land: { tick, at: snap },
      match,
      hud: "tags",
      gears: [
        { at: snap - 0.1, speed: 1 },
        { at: snap, speed: 0.4 },
        { at: to, speed: 0.6 },
      ],
      track: {
        on: prey,
        keys: [
          { ...key, at: chase, far: 26, pitch: 0.62, turn: 0.7 },
          { ...key, at: snap, far: 17, pitch: 0.3, turn: 0.95 },
          { ...key, at: to, y: 7, far: 19, pitch: 0.08, turn: 1.1 },
        ],
      },
    },
  ];
}

export function calls(score: Score): Cut[] {
  const [dyeing, cooking, aiming] = [0, 1, 2].map((nth) => onset(score, "shout", nth)) as [
    number,
    number,
    number,
  ];
  return [
    dye(dyeing, cooking),
    cook(cooking, aiming),
    ...hunted(aiming, onset(score, "clapper"), onset(score, "clapper", 11), onset(score, "brawl")),
  ];
}

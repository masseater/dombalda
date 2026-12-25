import { TICKS } from "#/rules/index.ts";
import type { Cut } from "./cut.ts";
import { MOMENTS } from "./moments.ts";
import { onset } from "./score.ts";
import type { Score } from "./score.ts";

const CREW_NAMES = ["あなた", "友だち", "友だち"];

const ANGLES = [
  { far: 15, pitch: 0.3, turn: 0.5 },
  { far: 18, pitch: 0.5, turn: -0.5 },
  { far: 13, pitch: 0.2, turn: 0.9 },
  { far: 20, pitch: 0.62, turn: 0.1 },
  { far: 14, pitch: 0.24, turn: -0.9 },
  { far: 17, pitch: 0.4, turn: 0.35 },
  { far: 12.5, pitch: 0.18, turn: -0.3 },
  { far: 19, pitch: 0.55, turn: 0.7 },
];

function brawl(score: Score): Cut[] {
  const { match, tick } = MOMENTS.brawl;
  const [desk, phones, ladle] = [
    onset(score, "brawl"),
    onset(score, "brawl", 1),
    onset(score, "ladle"),
  ];
  const cast = { match, land: { tick, at: desk + 1 } };
  return [
    { ...cast, name: "brawl-desk", from: desk, to: phones, hud: "whole" },
    {
      ...cast,
      name: "brawl-phones",
      from: phones,
      to: ladle,
      phones: [0, 1, 2],
      captions: CREW_NAMES.map((words, nth) => ({
        kind: "slip",
        words,
        at: phones + nth * (60 / score.bpm),
        x: 0.5 + (nth - 1) * 0.29,
        y: 0.955,
        size: 0.034,
        tilt: [-1.5, 1, -0.8][nth]!,
      })),
    },
  ];
}

function ladle(score: Score): Cut {
  const { match, tick } = MOMENTS.ladle;
  const [from, pour, to] = [onset(score, "ladle"), onset(score, "pour"), onset(score, "shime")];
  const key = { x: 0, z: 0, fov: 36 };
  return {
    name: "ladle",
    from,
    to,
    land: { tick, at: pour },
    match,
    track: {
      on: "ladle",
      keys: [
        { ...key, at: from, y: 6, far: 30, pitch: 0.16, turn: 0.7 },
        { ...key, at: pour, y: 7, far: 34, pitch: 0.2, turn: 0.35 },
        { ...key, at: to, y: 2, far: 25, pitch: 0.34, turn: 0 },
      ],
    },
  };
}

function bell(score: Score): Cut {
  const { match, tick } = MOMENTS.shime;
  const [from, to] = [onset(score, "shime"), onset(score, "drop")];
  const key = { x: 0, y: 0, z: 0, pitch: 0.5, fov: 42 };
  return {
    name: "bell",
    from,
    to,
    land: { tick, at: from + 0.1 },
    match,
    track: {
      keys: [
        { ...key, at: from, far: 120, turn: 0.3 },
        { ...key, at: to, far: 84, turn: 0.1 },
      ],
    },
  };
}

function fights(score: Score): Cut[] {
  const [from, to] = [onset(score, "drop"), onset(score, "crisis")];
  const each = (to - from) / MOMENTS.fights.length;
  return MOMENTS.fights.map(({ match, tick, x, z }, at): Cut => {
    const began = from + at * each;
    const angle = { x, y: 1.6, z, fov: 34, ...ANGLES[at]! };
    return {
      name: `fight-${at.toString()}`,
      from: began,
      to: began + each,
      land: { tick, at: began + each / 4 },
      match,
      gears: [
        { at: began + each / 4, speed: 1 },
        { at: began + each / 3, speed: 0.55 },
        { at: began + each / 2, speed: 1 },
      ],
      track: {
        keys: [
          { ...angle, at: began },
          { ...angle, at: began + each, far: angle.far * 0.82, turn: angle.turn * 0.7 },
        ],
      },
    };
  });
}

export function brink(score: Score): Cut[] {
  const { match, tick, x, z } = MOMENTS.melt;
  const [from, hush, fall, to] = [
    onset(score, "crisis"),
    score.bars.findLast((bar) => bar < onset(score, "core") - 0.1)!,
    onset(score, "core"),
    onset(score, "title", 1),
  ];
  const key = { x, z, fov: 34 };
  const stamps = [0, 1, 2].map((nth) => onset(score, "stamp", nth));
  return [
    {
      name: "brink",
      from,
      to: hush,
      land: { tick: tick - Math.round(1.2 * TICKS), at: hush },
      match,
      track: {
        keys: [
          { ...key, at: from, y: 3, far: 34, pitch: 0.36, turn: 1 },
          { ...key, at: hush, y: 2.4, far: 18, pitch: 0.2, turn: 0.55 },
        ],
      },
    },
    {
      name: "fallen",
      from: hush,
      to,
      land: { tick, at: fall },
      match,
      gears: [
        { at: fall - 0.2, speed: 0.6 },
        { at: fall, speed: 0.35 },
        { at: fall + 0.8, speed: 0.6 },
        { at: fall + 1.6, speed: 1 },
      ],
      track: {
        keys: [
          { ...key, at: hush, y: 2.6, far: 14, pitch: 0.14, turn: 0.3 },
          { ...key, at: fall, y: 2.8, far: 12.5, pitch: 0.14, turn: 0.2 },
          { ...key, at: fall + 2, y: 3, far: 26, pitch: 0.26, turn: -0.1 },
          { ...key, at: to, y: 3, far: 30, pitch: 0.3, turn: -0.2 },
        ],
      },
      captions: stamps.map((at, nth) => ({
        kind: "stamp",
        at,
        x: 0.3 + nth * 0.2,
        y: 0.5,
        size: 0.26,
        tilt: [-9, 6, -4][nth]!,
      })),
    },
  ];
}

export function battle(score: Score): Cut[] {
  return [...brawl(score), ladle(score), bell(score), ...fights(score), ...brink(score)];
}

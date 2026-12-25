import { AKA } from "#/rules/index.ts";
import { battle } from "./battle.ts";
import { calls } from "./calls.ts";
import type { Caption } from "./captions.ts";
import type { Cut } from "./cut.ts";
import { opening, shore } from "./opening.ts";
import { parade } from "./parade.ts";
import { onset } from "./score.ts";
import type { Score } from "./score.ts";

const FACTS = ["3 対 3 のなべ合戦", "友だちと 3 人まで", "ブラウザですぐ開店"];

function flicker(end: number): Caption {
  return {
    kind: "lamp",
    steps: [
      { at: end - 1.6, dark: 0.55 },
      { at: end - 1.52, dark: 0 },
      { at: end - 1.3, dark: 0.7 },
      { at: end - 1.22, dark: 0.15 },
      { at: end - 0.9, dark: 0.9 },
      { at: end - 0.25, dark: 1 },
    ],
  };
}

function curtain(score: Score): Cut {
  const from = onset(score, "title", 1);
  const key = { x: 0, y: 24, z: 0, pitch: 0.13, turn: 0, fov: 34 };
  return {
    name: "curtain",
    from,
    to: score.secs,
    land: { tick: 60, at: from },
    drama: shore(AKA),
    track: {
      keys: [
        { ...key, at: from, far: 330 },
        { ...key, at: score.secs, far: 400 },
      ],
    },
    captions: [
      { kind: "sign", at: from, x: 0.5, y: 0.3, size: 0.25 },
      ...FACTS.map((words, nth): Caption => ({
        kind: "slip",
        words,
        at: onset(score, "title", nth + 2),
        x: 0.22 + nth * 0.28,
        y: 0.72,
        size: 0.036,
        tilt: [-1.5, 0.8, -0.6][nth]!,
      })),
      {
        kind: "slip",
        words: "masseater.github.io/dombalda",
        at: onset(score, "bell", 1),
        x: 0.5,
        y: 0.86,
        size: 0.05,
      },
      flicker(score.secs),
    ],
  };
}

export function storyboard(score: Score): Cut[] {
  return [...opening(score), ...parade(score), ...calls(score), ...battle(score), curtain(score)];
}

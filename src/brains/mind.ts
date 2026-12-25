import { diceOf } from "#/rules/index.ts";
import type { Act, Call } from "#/rules/index.ts";

export type Aim =
  | "lane"
  | "rest"
  | "fight"
  | "yield"
  | "muster"
  | "hunt"
  | "siege"
  | "guard"
  | "shun"
  | "heed";

export interface Mind {
  dice: number;
  seq: number;
  aim: Aim;
  since: number;
  x: number;
  z: number;
  foe: number;
  post: number;
  lane: number;
  laneAt: number;
  lead: number;
  stray: number;
  think: number;
  beat: number;
  mood: number;
  sway: number;
  turnAt: number;
  headX: number;
  headZ: number;
  moveX: number;
  moveZ: number;
  turn: number;
  span: number;
  keys: number;
  face: number;
  reach: number;
  castAt: number;
  spree: number;
  swungAt: number;
  lullTo: number;
  poise: Act;
  poiseTo: number;
  heeds: { key: number; due: number }[];
  word: Call;
  wordBy: number;
  wordTo: number;
  reply: Call;
  replyAt: number;
  quarry: number;
  quarryAt: number;
  spoke: number;
  struck: number;
  boredTo: number;
}

export function freshMind(seed: number): Mind {
  return {
    dice: seed >>> 0,
    seq: 0,
    aim: "lane",
    since: 0,
    x: 0,
    z: 0,
    foe: -1,
    post: -1,
    lane: -1,
    laneAt: 0,
    lead: 0,
    stray: 0,
    think: 0,
    beat: 0,
    mood: 1,
    sway: 1,
    turnAt: 0,
    headX: 0,
    headZ: 0,
    moveX: 0,
    moveZ: 0,
    turn: 0,
    span: 0,
    keys: 0,
    face: 0,
    reach: 0,
    castAt: 0,
    spree: 0,
    swungAt: -999,
    lullTo: 0,
    poise: "none",
    poiseTo: 0,
    heeds: [],
    word: "none",
    wordBy: -1,
    wordTo: 0,
    reply: "none",
    replyAt: 0,
    quarry: -1,
    quarryAt: -999,
    spoke: -999,
    struck: -999,
    boredTo: 0,
  };
}

export function roll(mind: Mind): number {
  mind.dice = (mind.dice + 1) >>> 0;
  return diceOf(mind.dice).next();
}

export function between(mind: Mind, low: number, high: number): number {
  return low + (high - low) * roll(mind);
}

export function aimFor(mind: Mind, aim: Aim, x: number, z: number, tick: number): void {
  if (mind.aim !== aim) mind.since = tick;
  mind.aim = aim;
  mind.x = x;
  mind.z = z;
}

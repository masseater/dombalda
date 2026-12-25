import { clamp } from "#/math.ts";

export const MASS = {
  plain: 1000,
  first: 550,
  cap: 850,
  reborn: 0.55,
  ult: 0.75,
  cost: 0.3,
  segments: 10,
  scraps: 0.7,
  burst: 0.42,
} as const;

export const GROWTH = {
  eaten: 0.08,
  slain: 0.13,
  aided: 0.06,
  lost: 0.06,
  least: 700,
  most: 4200,
  catchUp: { low: 0.5, high: 2 },
  tier: 250,
} as const;

export function sizeOf(mass: number): number {
  return Math.sqrt(clamp(mass, 260, 6000) / MASS.plain);
}

export function mightOf(mass: number): number {
  return clamp(Math.sqrt(mass / MASS.plain), 0.72, 1.9);
}

export function segmentsOf(mass: number, cap: number): number {
  return Math.ceil(clamp(mass / cap, 0, 1) * MASS.segments - 0.001);
}

export const BODY = {
  radius: 7.6,
  apart: 1.5,
  swift: 9,
  turn: 7,
  buffer: 0.28,
  calm: 5,
  downed: 0.75,
  steady: 0.9,
  respawn: 7,
  respawnUp: 0.02,
  gravity: 90,
  lean: 12,
  wide: 1.1,
  contact: 5,
  slip: 0.2,
  riposte: 0.8,
  spring: 2.2,
  chain: 0.4,
  sinks: 0.7,
} as const;

export const CRUSH = {
  low: 0.34,
  raze: 0.9,
  bite: 2,
  push: 42,
  dragLow: 0.82,
  dragHigh: 0.88,
  smash: 330,
  crash: 26,
  halt: 48,
  stun: 0.35,
  keep: 0.86,
} as const;

export const SCRAP_RULE = {
  most: 96,
  ripe: 0.5,
  near: 9,
  lasts: 34,
} as const;

export const MOB_BODY = {
  dump: { hp: 120, radius: 4.6, pace: 15, sight: 30, reach: 12, harm: 7, post: 16, every: 1 },
  pump: { hp: 90, radius: 4.4, pace: 15, sight: 46, reach: 42, harm: 13, post: 30, every: 1.8 },
} as const;

export const WAVES = { first: 5, every: 24, dumps: 3, pumps: 1, gapBetween: 0.75 } as const;

export const POST_BODY = {
  pylon: { hp: 2500, radius: 7, reach: 62, harm: 34, every: 0.8, high: 64 },
  tower: { hp: 5600, radius: 17, reach: 66, harm: 52, every: 0.9, high: 210 },
  hero: [0.6, 0.8, 1],
} as const;

export const GAS_RULE = { size: 42, harm: 190 } as const;

export const FLOW_RULE = { ready: 3 } as const;

export function respawnOf(clock: number): number {
  return BODY.respawn + BODY.respawnUp * clock;
}

import { clamp } from "#/math.ts";
import type { Done } from "./cues.ts";
import type { Kit } from "./kit.ts";

export const DONENESS = {
  fresh: 0,
  spent: 0,
  warm: 30,
  prime: 80,
  over: 100,
  most: 130,
  linger: 0.6,
  might: { raw: 1, warm: 1.08, prime: 1.22, over: 1.1 },
  frail: 1.25,
  haste: 0.08,
} as const;

export function doneOf(done: number): Done {
  return done >= DONENESS.over
    ? "over"
    : done >= DONENESS.prime
      ? "prime"
      : done >= DONENESS.warm
        ? "warm"
        : "raw";
}

export const SOUP = {
  cells: 48,
  every: 6,
  spread: 1.1,
  settle: 0.55,
  mob: { size: 3.4, rate: 0.9 },
  hero: { size: 2.6, rate: 0.35 },
  bag: { size: 13, rate: 1.5 },
  core: { size: 17, rate: 2.5 },
  naruto: { size: 10, rate: 1.8 },
  fall: 8.5,
  mobFall: 3,
  bagFall: 13,
} as const;

export const HERO_BODY = {
  radius: 1.1,
  swift: 13,
  diveFar: 6,
  buffer: 0.28,
  powerUp: 0.06,
  calm: 6,
  regen: 0.008,
  bagRegen: 0.03,
  coreRegen: 0.16,
  respawn: 6,
  respawnUp: 1.4,
  respawnShime: 4,
} as const;

export const LEVELS = {
  most: 10,
  first: 100,
  more: 42,
  near: 16,
  shared: 0.65,
  chase: 0.15,
  ball: 17,
  egg: 40,
  aku: 150,
  hashi: 60,
  naruto: 45,
  bag: 160,
  hero: 90,
  heroPrice: 0.09,
  spices: [4, 7, 10],
} as const;

export function xpTo(level: number): number {
  return LEVELS.first + LEVELS.more * (level - 1);
}

export const PRICE = {
  base: 480,
  level: 60,
  kill: 220,
  assist: 90,
  bag: 300,
  fall: 0.45,
} as const;

export const WAVES = {
  balls: 4,
  shimeBalls: 2,
  shimeEggs: 1,
  eggEvery: 3,
  gapBetween: 0.55,
} as const;

export const MOB_BODY = {
  ball: {
    hp: 250,
    hpUp: 9,
    radius: 0.75,
    pace: 4.8,
    sight: 7,
    reach: 1.6,
    harm: 14,
    postHarm: 16,
    every: 0.95,
    windup: 0.3,
  },
  egg: {
    hp: 420,
    hpUp: 16,
    radius: 1,
    pace: 4.3,
    sight: 9,
    reach: 8,
    harm: 30,
    postHarm: 70,
    every: 1.7,
    windup: 0.45,
  },
  aku: {
    hp: 4400,
    hpUp: 110,
    radius: 2.6,
    pace: 5,
    sight: 9,
    reach: 9,
    harm: 120,
    postHarm: 0,
    every: 2.4,
    windup: 0.3,
  },
} as const;

export const AKU_RULE = {
  leash: 12,
  hush: 30,
  mend: 0.06,
  slam: { size: 3.4, arm: 0.85 },
} as const;

export const LADLE_RULE = {
  aim: 7.5,
  pour: 4.5,
  every: 0.3,
  size: 7.5,
  paint: 11,
  harm: 42,
  post: 120,
} as const;

export const POST_BODY = {
  bag: { hp: 3200, radius: 1.8, reach: 11, harm: 92, every: 1.15, grow: 0.3, growMost: 4 },
  core: { hp: 3200, radius: 2.8, reach: 10.5, harm: 110, every: 1.1, grow: 0.3, growMost: 4 },
  naruto: { hp: 1400, radius: 1.9, reach: 0, harm: 0, every: 1, grow: 0, growMost: 0 },
  speed: 19,
  hero: 0.62,
  alone: 0.3,
  escort: 14,
  tender: 0.5,
  shime: 1.5,
  mend: 0.03,
} as const;

export const CALL_EVERY = 2;

export const HASHI_RULE = {
  seek: 5.2,
  pace: 7.3,
  settle: 1.3,
  lock: 0.8,
  settled: 1.2,
  snap: 0.35,
  lift: 1.4,
  size: 3.3,
  out: 9,
  hush: 25,
  bag: 600,
} as const;

export const FLOW_RULE = {
  ready: 3,
  shimeHeat: 1.7,
} as const;

export function respawnOf(level: number, shime: boolean): number {
  return HERO_BODY.respawn + HERO_BODY.respawnUp * level + (shime ? HERO_BODY.respawnShime : 0);
}

export function priceOf(kit: Kit): number {
  return Math.round(PRICE.base * (kit.worth ?? 1));
}

export function powerOf(level: number): number {
  return 1 + HERO_BODY.powerUp * (clamp(level, 1, LEVELS.most) - 1);
}

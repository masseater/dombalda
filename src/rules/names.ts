export const AKA = 0;
export const AO = 1;
export const WILD = 2;
export const SIDES = [AKA, AO] as const;
export type Side = (typeof SIDES)[number];

export const CREW = 3;

export function rival(side: Side): Side {
  return side === AKA ? AO : AKA;
}

export const HEROES = ["futo", "kanjo", "kaitai"] as const;
export type HeroId = (typeof HEROES)[number];

export const SLOTS = ["attack", "a", "b", "ult", "leap"] as const;
export type Slot = (typeof SLOTS)[number];
export const ACTS = ["none", ...SLOTS, "eat"] as const;
export type Act = (typeof ACTS)[number];
export type Deed = Exclude<Act, "none">;

export const TEMPERS = ["easy", "plain", "keen"] as const;
export type TemperId = (typeof TEMPERS)[number];

export const MOBS = ["dump", "pump"] as const;
export type MobKind = (typeof MOBS)[number];
export const POSTS = ["pylon", "tower"] as const;
export type PostKind = (typeof POSTS)[number];
export const PHASES = ["ready", "day", "dusk", "night", "over"] as const;
export type Phase = (typeof PHASES)[number];
export const WINNERS = ["none", "aka", "ao", "draw"] as const;
export const CALLS = ["none", "come", "back", "push", "thanks", "aye"] as const;
export const WAYS = [-1, 1] as const;
export const RUNS = ["due", "come", "halt", "leave", "wreck"] as const;
export type RunKind = (typeof RUNS)[number];
export const FORMS = ["disc", "lane", "fan"] as const;
export type Form = (typeof FORMS)[number];
export const ZONES = ["crate", "drop", "ring", "express", "spin", "blast"] as const;
export type ZoneKind = (typeof ZONES)[number];
export const SCRAPS = ["town", ...HEROES, "cargo"] as const;
export type ScrapKind = (typeof SCRAPS)[number];

export const MARK = {
  slow: 1,
  stun: 2,
  flung: 4,
  down: 8,
  held: 16,
  holding: 32,
  steel: 64,
  leap: 128,
  steady: 256,
  safe: 512,
} as const;

export const NOBODY = 0xffff;
export const POST_IDS = 16;
export const TRAIN_IDS = 80;
export const MOB_IDS = 100;

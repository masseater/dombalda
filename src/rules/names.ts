export const AKA = 0;
export const SHIRO = 1;
export const WILD = 2;
export const SIDES = [AKA, SHIRO] as const;
export type Side = (typeof SIDES)[number];
export type Camp = Side | typeof WILD;

export const CREW = 3;

export function rival(side: Side): Side {
  return side === AKA ? SHIRO : AKA;
}

export function tint(side: Side): 1 | -1 {
  return side === AKA ? 1 : -1;
}

export const HEROES = [
  "ebi",
  "negi",
  "tofu",
  "gyu",
  "mochi",
  "hamaguri",
  "shiitake",
  "kani",
] as const;
export type HeroId = (typeof HEROES)[number];

export const ACTS = ["none", "attack", "a", "b", "ult", "dive"] as const;
export type Act = (typeof ACTS)[number];
export type Slot = Exclude<Act, "none">;

export const SPICES = [
  "none",
  "ponzu",
  "goma",
  "rayu",
  "oroshi",
  "shichimi",
  "yuzu",
  "tamago",
  "momiji",
] as const;
export type Spice = (typeof SPICES)[number];

export const TEMPERS = ["easy", "plain", "keen"] as const;
export type TemperId = (typeof TEMPERS)[number];

export const MOBS = ["ball", "egg", "aku"] as const;
export const POSTS = ["bag", "core", "naruto"] as const;
export type PostKind = (typeof POSTS)[number];
export const PHASES = ["ready", "boil", "shime", "over"] as const;
export type Phase = (typeof PHASES)[number];
export const WINNERS = ["none", "aka", "shiro", "draw"] as const;
export const HASHI = ["away", "seek", "lock", "snap", "lift"] as const;
export const LADLE = ["away", "aim", "pour"] as const;
export const CALLS = ["none", "come", "back", "push", "thanks", "aye"] as const;
export type Call = (typeof CALLS)[number];
export const FORMS = ["disc", "lane", "fan"] as const;
export type Form = (typeof FORMS)[number];
export const SHOTS = ["boil", "yolk", "wagiri", "teppo", "hira", "nobi", "suna", "houshi"] as const;
export type ShotKind = (typeof SHOTS)[number];
export const ZONES = [
  "slam",
  "peel",
  "shiraga",
  "kado",
  "kuzushi",
  "shabu",
  "shimofuri",
  "torimochi",
  "fukure",
  "dashi",
  "tsuyu",
  "kumo",
  "kasa",
  "koura",
  "awa",
] as const;
export type ZoneKind = (typeof ZONES)[number];

export const MARK = {
  slow: 1,
  stun: 2,
  root: 4,
  burn: 8,
  haste: 16,
  dive: 32,
  air: 64,
  unseen: 128,
  steel: 256,
  held: 512,
  ward: 1024,
} as const;

export const NOBODY = 0xffff;
export const POST_IDS = 16;
export const MOB_IDS = 100;

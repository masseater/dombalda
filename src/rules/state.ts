import { choice, fixed, flag, ratio, record, turn, u16, u32, u8 } from "#/wire/index.ts";
import type { TypeOf } from "#/wire/index.ts";
import {
  ACTS,
  FORMS,
  HASHI,
  HEROES,
  LADLE,
  MOBS,
  PHASES,
  POSTS,
  SHOTS,
  SPICES,
  WINNERS,
  ZONES,
} from "./names.ts";
import type { Camp, Side } from "./names.ts";
import type { Field } from "#/wire/index.ts";
import type { Cue } from "./cues.ts";

const place = fixed(250);
const tenth = fixed(10);
const side = u8 as Field<Side>;
const camp = u8 as Field<Camp>;

export const HERO = record({
  id: u8,
  side,
  hero: choice(HEROES),
  x: place,
  z: place,
  lift: place,
  face: turn,
  hp: u16,
  hpMax: u16,
  guard: u16,
  level: u8,
  xp: ratio,
  done: fixed(100),
  price: u16,
  out: tenth,
  act: choice(ACTS),
  step: u8,
  since: u16,
  aimX: place,
  aimZ: place,
  marks: u16,
  spice1: choice(SPICES),
  spice2: choice(SPICES),
  spice3: choice(SPICES),
  kills: u8,
  deaths: u8,
  assists: u8,
  human: flag,
});
export type HeroState = TypeOf<typeof HERO>;

export const MOB = record({
  id: u16,
  side: camp,
  mob: choice(MOBS),
  x: place,
  z: place,
  hp: ratio,
  swings: u8,
});
export type MobState = TypeOf<typeof MOB>;

export const SHOT = record({
  id: u16,
  side,
  shot: choice(SHOTS),
  by: u16,
  x: place,
  z: place,
  face: turn,
  speed: tenth,
  homing: flag,
  born: u32,
});
export type ShotState = TypeOf<typeof SHOT>;

export const ZONE = record({
  id: u16,
  side: camp,
  zone: choice(ZONES),
  form: choice(FORMS),
  by: u16,
  x: place,
  z: place,
  face: turn,
  size: place,
  wide: place,
  born: u32,
  arm: u16,
  last: u16,
});
export type ZoneState = TypeOf<typeof ZONE>;

export const POST = record({
  id: u8,
  side,
  post: choice(POSTS),
  x: place,
  z: place,
  hp: u16,
  hpMax: u16,
  shut: flag,
  prey: u16,
});
export type PostState = TypeOf<typeof POST>;

export const FLOW = record({
  phase: choice(PHASES),
  clock: tenth,
  winner: choice(WINNERS),
  share: ratio,
  killsAka: u8,
  killsShiro: u8,
  hashi: choice(HASHI),
  hashiSince: u16,
  hashiX: place,
  hashiZ: place,
  hashiFace: turn,
  hashiPrey: u16,
  hashiIn: u8,
  ladle: choice(LADLE),
  ladleSide: side,
  ladleSince: u16,
  ladleX: place,
  ladleZ: place,
  akuIn: u8,
});
export type FlowState = TypeOf<typeof FLOW>;

export const OWN = record({
  seq: u16,
  vx: place,
  vz: place,
  coolAttack: u16,
  coolA: u16,
  coolB: u16,
  coolDive: u16,
  rushX: place,
  rushZ: place,
  rush: u16,
  hopSpan: u16,
  pace: fixed(1000),
  tempo: fixed(1000),
  held: u16,
  rooted: u16,
  fired: flag,
  wish: choice(ACTS),
  wishLeft: u8,
  combo: u8,
  comboLeft: u8,
  offer1: choice(SPICES),
  offer2: choice(SPICES),
  offer3: choice(SPICES),
});
export type OwnState = TypeOf<typeof OWN>;

export interface Tally {
  dealt: number;
  taken: number;
  healed: number;
  toPosts: number;
  painted: number;
  snared: number;
  stewed: number;
}

export interface Snapshot {
  tick: number;
  flow: FlowState;
  heroes: HeroState[];
  mobs: MobState[];
  shots: ShotState[];
  zones: ZoneState[];
  posts: PostState[];
  soup: Uint8Array;
  cues: Cue[];
}

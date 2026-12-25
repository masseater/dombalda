import { choice, fixed, flag, ratio, record, turn, u16, u32, u8 } from "#/wire/index.ts";
import type { TypeOf } from "#/wire/index.ts";
import type { Cue } from "./cues.ts";
import {
  ACTS,
  FORMS,
  HEROES,
  MOBS,
  PHASES,
  POSTS,
  RUNS,
  SCRAPS,
  SIDES,
  SLOTS,
  WAYS,
  WILD,
  WINNERS,
  ZONES,
} from "./names.ts";

export const place = fixed(80);
const tenth = fixed(10);
const side = choice(SIDES);
const camp = choice([...SIDES, WILD]);

export const HERO = record({
  id: u8,
  side,
  hero: choice(HEROES),
  x: place,
  z: place,
  lift: place,
  face: turn,
  mass: u16,
  cap: u16,
  out: tenth,
  act: choice(ACTS),
  step: u8,
  since: u16,
  aimX: place,
  aimZ: place,
  marks: u16,
  prey: u16,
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

export const ZONE = record({
  id: u16,
  side: camp,
  zone: choice(ZONES),
  form: choice(FORMS),
  by: u16,
  fromX: place,
  fromZ: place,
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

export const TRAIN = record({
  id: u16,
  line: choice(WAYS),
  way: choice(WAYS),
  run: choice(RUNS),
  x: place,
  pace: place,
  hp: ratio,
  mass: u16,
  born: u32,
});
export type TrainState = TypeOf<typeof TRAIN>;

export const SCRAP = record({
  id: u16,
  scrap: choice(SCRAPS),
  x: place,
  z: place,
  mass: u16,
  born: u32,
});
export type ScrapState = TypeOf<typeof SCRAP>;

export const FLOW = record({
  phase: choice(PHASES),
  clock: tenth,
  winner: choice(WINNERS),
  killsAka: u8,
  killsAo: u8,
});
export type FlowState = TypeOf<typeof FLOW>;

export const OWN = record({
  seq: u16,
  vx: place,
  vz: place,
  coolAttack: u16,
  coolA: u16,
  coolB: u16,
  coolUlt: u16,
  coolLeap: u16,
  rushX: fixed(60),
  rushZ: fixed(60),
  rush: u16,
  rushSpan: u16,
  arc: place,
  pace: fixed(1000),
  held: u16,
  downLeft: u16,
  fired: flag,
  met: flag,
  riposte: u8,
  wish: choice(["none", ...SLOTS]),
  wishLeft: u8,
  combo: u8,
  comboLeft: u8,
});
export type OwnState = TypeOf<typeof OWN>;

export const TALLY = record({
  dealt: u32,
  taken: u32,
  eaten: u32,
  toPosts: u32,
  razed: u16,
  thrown: u16,
});
export type Tally = TypeOf<typeof TALLY>;

export interface Snapshot {
  tick: number;
  flow: FlowState;
  heroes: HeroState[];
  mobs: MobState[];
  zones: ZoneState[];
  posts: PostState[];
  scraps: ScrapState[];
  trains: TrainState[];
  town: Uint8Array;
  cues: Cue[];
}

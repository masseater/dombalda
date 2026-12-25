import { atan2 } from "#/math.ts";
import {
  BODY,
  diceOf,
  GROWTH,
  HOMES,
  LOTS,
  MASS,
  NOBODY,
  POST_BODY,
  POST_IDS,
  POSTS_AT,
  ticks,
  TRAIN_LONG,
  WAVES,
} from "#/rules/index.ts";
import type {
  Act,
  Blow,
  Cue,
  Dice,
  FlowState,
  HeroId,
  HeroState,
  Lot,
  MobKind,
  MobState,
  OwnState,
  Patch,
  PostState,
  Rush,
  ScrapState,
  Side,
  Snapshot,
  Tally,
  Hop,
  TrainState,
  ZoneState,
} from "#/rules/index.ts";

export interface Hero extends HeroState, OwnState, Tally {
  homeX: number;
  homeZ: number;
  slow: number;
  slowLeft: number;
  steel: number;
  steelLeft: number;
  steady: number;
  safe: number;
  calm: number;
  outLeft: number;
  shed: number;
  grip: number;
  gripLeft: number;
  gripBlow: Blow | null;
  gripBy: number;
  dash: Rush | null;
  land: Hop["land"] | null;
  struck: number[];
  brink: boolean;
  tier: number;
  wrongs: [id: number, tick: number][];
  callLeft: number;
}

export interface Mob extends MobState {
  health: number;
  healthMax: number;
  lane: number;
  wait: number;
}

export interface Zone extends ZoneState {
  act: Act;
  spec: Patch;
  mass: number;
}

export interface Post extends PostState {
  wait: number;
}

export interface Train extends TrainState {
  health: number;
  healthMax: number;
  rammed: number[];
  wrongs: Hero["wrongs"];
  laid: number;
}

export interface Fuse {
  lot: number;
  tick: number;
  by: number;
  face: number;
}

export interface World extends Snapshot {
  dice: Dice;
  flow: FlowState;
  heroes: Hero[];
  mobs: Mob[];
  zones: Zone[];
  posts: Post[];
  scraps: ScrapState[];
  trains: Train[];
  runs: number;
  lots: number[];
  torn: number[];
  fuses: Fuse[];
  ids: number;
  wave: number;
  nextWave: number;
  spawns: { tick: number; side: Side; mob: MobKind; lane: number }[];
}

export interface Seat {
  side: Side;
  hero: HeroId;
  human: boolean;
}

export interface Setup {
  seed: number;
  seats: readonly Seat[];
}

export const tierOf = (cap: number): number => Math.floor(cap / GROWTH.tier);

function heroOf(seat: Seat, id: number, order: number): Hero {
  const home = HOMES[seat.side]![order]!;
  return {
    id,
    side: seat.side,
    hero: seat.hero,
    x: home.x,
    z: home.z,
    lift: 0,
    face: atan2(0, -home.x),
    mass: MASS.first,
    cap: MASS.cap,
    out: 0,
    act: "none",
    step: 0,
    since: 0,
    aimX: home.x,
    aimZ: home.z,
    marks: 0,
    prey: NOBODY,
    kills: 0,
    deaths: 0,
    assists: 0,
    human: seat.human,
    seq: 0,
    vx: 0,
    vz: 0,
    coolAttack: 0,
    coolA: 0,
    coolB: 0,
    coolUlt: 0,
    coolLeap: 0,
    rushX: 0,
    rushZ: 0,
    rush: 0,
    rushSpan: 0,
    arc: 0,
    pace: 1,
    held: 0,
    downLeft: 0,
    fired: false,
    met: false,
    riposte: 0,
    wish: "none",
    wishLeft: 0,
    combo: 0,
    comboLeft: 0,
    dealt: 0,
    taken: 0,
    eaten: 0,
    toPosts: 0,
    razed: 0,
    thrown: 0,
    homeX: home.x,
    homeZ: home.z,
    slow: 0,
    slowLeft: 0,
    steel: 0,
    steelLeft: 0,
    steady: 0,
    safe: 0,
    calm: ticks(BODY.calm),
    outLeft: 0,
    shed: 0,
    grip: NOBODY,
    gripLeft: 0,
    gripBlow: null,
    gripBy: NOBODY,
    dash: null,
    land: null,
    struck: [],
    brink: false,
    tier: tierOf(MASS.cap),
    wrongs: [],
    callLeft: 0,
  };
}

export function createWorld(setup: Setup): World {
  const orders: [number, number] = [0, 0];
  return {
    dice: diceOf(setup.seed),
    tick: 0,
    flow: { phase: "ready", clock: 0, winner: "none", killsAka: 0, killsAo: 0 },
    heroes: setup.seats.map((seat, id) => heroOf(seat, id, orders[seat.side]++)),
    mobs: [],
    zones: [],
    posts: POSTS_AT.map((spot, at) => ({
      id: POST_IDS + at,
      ...spot,
      hp: POST_BODY[spot.post].hp,
      hpMax: POST_BODY[spot.post].hp,
      shut: spot.post === "tower",
      prey: NOBODY,
      wait: 0,
    })),
    scraps: [],
    trains: [],
    runs: 0,
    town: new Uint8Array(LOTS.length).fill(255),
    cues: [],
    lots: LOTS.map((lot) => lot.hp),
    torn: LOTS.map(() => 0),
    fuses: [],
    ids: 0,
    wave: 0,
    nextWave: ticks(WAVES.first),
    spawns: [],
  };
}

export function laden(world: World, lot: Lot): boolean {
  return world.trains.some(({ run, line, way, x }) => {
    if (run === "due" || run === "wreck" || lot.z * line < 0) return false;
    const tail = x - way * TRAIN_LONG;
    return lot.x + lot.w / 2 > Math.min(x, tail) && lot.x - lot.w / 2 < Math.max(x, tail);
  });
}

export function freshId(world: World): number {
  world.ids = (world.ids + 1) % 60000;
  return world.ids + 100;
}

export function cue(world: World, next: Cue): void {
  world.cues.push(next);
}

export function alive(hero: Hero): boolean {
  return hero.outLeft === 0;
}

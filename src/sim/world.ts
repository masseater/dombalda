import { atan2, cos, sin } from "#/math.ts";
import { kitOf } from "#/heroes/index.ts";
import {
  AKA,
  CREW,
  diceOf,
  DONENESS,
  LEVELS,
  NOBODY,
  POST_BODY,
  POST_IDS,
  POT,
  priceOf,
  ticks,
} from "#/rules/index.ts";
import type {
  Act,
  Arena,
  Blow,
  Cue,
  Dice,
  FlowState,
  HeroId,
  HeroState,
  MobState,
  OwnState,
  Patch,
  PostState,
  ShotState,
  Side,
  Snapshot,
  Tally,
  ZoneState,
} from "#/rules/index.ts";
import { Soup } from "./soup.ts";

export interface Hero extends HeroState, OwnState, Tally {
  homeX: number;
  homeZ: number;
  slow: number;
  slowLeft: number;
  haste: number;
  hasteLeft: number;
  steel: number;
  steelLeft: number;
  burn: number;
  burnLeft: number;
  burnBy: number;
  burnAct: Act;
  ward: number;
  wardLeft: number;
  wardBy: number;
  dive: number;
  guardLeft: number;
  grabbed: boolean;
  outLeft: number;
  calm: number;
  provoked: number;
  streak: number;
  points: number;
  wrongs: Map<number, number>;
  offers: number[];
  offerLeft: number;
  shell: number;
  callLeft: number;
}

export interface Mob extends MobState {
  health: number;
  healthMax: number;
  lane: number;
  leg: number;
  prey: number;
  wait: number;
  windup: number;
  power: number;
  calm: number;
  last: Side;
}

export interface Shot extends ShotState {
  act: Act;
  atX: number;
  atZ: number;
  left: number;
  radius: number;
  blow: Blow;
  power: number;
  to: number;
  pierce: boolean;
  paint: number;
  struck: Set<number>;
}

export interface Zone extends ZoneState {
  act: Act;
  spec: Patch;
  power: number;
  prime: boolean;
  penned?: number[];
}

export interface Post extends PostState {
  lane: number;
  wait: number;
  heat: number;
  calm: number;
}

export interface World extends Snapshot {
  arena: Arena;
  dice: Dice;
  field: Soup;
  flow: FlowState;
  heroes: Hero[];
  mobs: Mob[];
  shots: Shot[];
  zones: Zone[];
  posts: Post[];
  ids: number;
  wave: number;
  nextWave: number;
  spawns: { tick: number; side: Side; lane: number; mob: MobState["mob"] }[];
  nextHashi: number;
  nextAku: number;
  ladleTo: number;
  soupTurn: number;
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

function heroOf(seat: Seat, id: number, arena: Arena, order: number): Hero {
  const kit = kitOf(seat.hero);
  const body = kit.body;
  const core = arena.posts.find((post) => post.side === seat.side && post.post === "core")!;
  const inward = atan2(-core.z, -core.x);
  const fan = inward + (order - (CREW - 1) / 2) * 0.7;
  const homeX = core.x + cos(fan) * 4.6;
  const homeZ = core.z + sin(fan) * 4.6;
  return {
    id,
    side: seat.side,
    hero: seat.hero,
    x: homeX,
    z: homeZ,
    lift: 0,
    face: inward,
    hp: body.hp,
    hpMax: body.hp,
    guard: 0,
    level: 1,
    xp: 0,
    done: DONENESS.fresh,
    price: priceOf(kit),
    out: 0,
    act: "none",
    step: 0,
    since: 0,
    aimX: homeX,
    aimZ: homeZ,
    marks: 0,
    spice1: "none",
    spice2: "none",
    spice3: "none",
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
    coolDive: 0,
    rushX: 0,
    rushZ: 0,
    rush: 0,
    hopSpan: 0,
    pace: 1,
    tempo: 1,
    held: 0,
    rooted: 0,
    offer1: "none",
    offer2: "none",
    offer3: "none",
    homeX,
    homeZ,
    fired: false,
    wish: "none",
    wishLeft: 0,
    combo: 0,
    comboLeft: 0,
    slow: 0,
    slowLeft: 0,
    haste: 0,
    hasteLeft: 0,
    steel: 0,
    steelLeft: 0,
    burn: 0,
    burnLeft: 0,
    burnBy: NOBODY,
    burnAct: "none",
    ward: 0,
    wardLeft: 0,
    wardBy: NOBODY,
    dive: 0,
    guardLeft: 0,
    grabbed: false,
    outLeft: 0,
    calm: 0,
    provoked: 0,
    streak: 0,
    points: 0,
    wrongs: new Map(),
    offers: [...LEVELS.spices],
    offerLeft: 0,
    shell: 0,
    dealt: 0,
    toPosts: 0,
    taken: 0,
    healed: 0,
    painted: 0,
    snared: 0,
    stewed: 0,
    callLeft: 0,
  };
}

export function createWorld(setup: Setup): World {
  const arena = POT;
  const field = new Soup(arena);
  const orders: [number, number] = [0, 0];
  const heroes = setup.seats.map((seat, id) => heroOf(seat, id, arena, orders[seat.side]++));
  const posts = arena.posts.map((spot, at): Post => {
    const body = POST_BODY[spot.post];
    return {
      id: POST_IDS + at,
      side: spot.side,
      post: spot.post,
      x: spot.x,
      z: spot.z,
      hp: body.hp,
      hpMax: body.hp,
      shut: spot.post === "core",
      prey: NOBODY,
      lane: spot.lane,
      wait: 0,
      heat: 0,
      calm: 0,
    };
  });
  return {
    arena,
    dice: diceOf(setup.seed),
    field,
    tick: 0,
    flow: {
      phase: "ready",
      clock: 0,
      winner: "none",
      share: field.share(),
      killsAka: 0,
      killsShiro: 0,
      hashi: "away",
      hashiSince: 0,
      hashiX: 0,
      hashiZ: 0,
      hashiFace: 0,
      hashiPrey: NOBODY,
      hashiIn: 0,
      ladle: "away",
      ladleSide: AKA,
      ladleSince: 0,
      ladleX: 0,
      ladleZ: 0,
      akuIn: 0,
    },
    heroes,
    mobs: [],
    shots: [],
    zones: [],
    posts,
    soup: field.pack(),
    cues: [],
    ids: 0,
    wave: 0,
    nextWave: ticks(arena.times.wave),
    spawns: [],
    nextHashi: ticks(arena.times.hashi),
    nextAku: ticks(arena.times.aku),
    ladleTo: NOBODY,
    soupTurn: 0,
  };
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

export function reachable(hero: Hero): boolean {
  return hero.outLeft === 0 && hero.dive === 0;
}

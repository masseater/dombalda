import { Brain } from "#/brains/index.ts";
import {
  BODY,
  EDGE,
  idle,
  KEY,
  LOTS,
  lotsNear,
  nearestIn,
  POST_BODY,
  sizeOf,
} from "#/rules/index.ts";
import type { Cue, HeroId, Intent, Lot, Side, Slot, Snapshot, TemperId } from "#/rules/index.ts";
import { Bout } from "#/sim/index.ts";

export interface Card {
  seed: number;
  heroes: readonly (readonly HeroId[])[];
  temper?: TemperId;
}

export const DRIVES = ["idle", "walk", "eat", "hurt", "flung", "fall", "break"] as const;
export type Drive = (typeof DRIVES)[number];

export interface Trial {
  hero: HeroId;
  slot: Slot | Drive;
  foe: HeroId;
  mass: number;
  far: number;
  x: number;
  z: number;
  step?: number;
  clock?: number;
}

export function still(world: Snapshot): Snapshot {
  return {
    tick: world.tick,
    flow: { ...world.flow },
    heroes: world.heroes.map((each) => ({ ...each })),
    mobs: world.mobs.map((each) => ({ ...each })),
    zones: world.zones.map((each) => ({ ...each })),
    posts: world.posts.map((each) => ({ ...each })),
    scraps: world.scraps.map((each) => ({ ...each })),
    trains: world.trains.map((each) => ({ ...each })),
    town: world.town.slice(),
    cues: [...world.cues],
  };
}

const FROM = 15;
const STANDS = 11;

function lastBlow({ world }: Bout, x: number, share: number): void {
  const theirs = world.posts.filter(({ side }) => side === 1);
  const near =
    x > 0
      ? theirs.toSorted((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]!
      : theirs.find(({ post }) => post === "tower")!;
  for (const post of world.posts)
    if (post === near) Object.assign(post, { hp: Math.ceil(post.hpMax * share), shut: false });
    else if (near.post === "tower" && post.side === near.side) post.hp = 0;
  Object.assign(world.heroes[0]!, { x: near.x - POST_BODY[near.post].radius - STANDS });
  Object.assign(world.heroes[1]!, { x: near.x - 40, z: near.z + 90 });
}

function atTable({ world }: Bout): void {
  const [own, foe] = [world.heroes[0]!, world.heroes[1]!];
  const wide = BODY.radius * sizeOf(own.mass);
  const seatOf = (lot: Lot) => ({ x: lot.x - lot.w / 2 - wide - 10, z: lot.z });
  const free = (lot: Lot) => {
    const { x, z } = seatOf(lot);
    return lotsNear(x, z, 40).every((each) => nearestIn(each, x, z).far > wide + 3);
  };
  const farOff = (lot: Lot) => Math.hypot(lot.x - own.x, lot.z - own.z);
  const meals = LOTS.filter((lot) => (lot.kind === "office" || lot.kind === "flat") && free(lot));
  Object.assign(own, seatOf(meals.toSorted((a, b) => farOff(a) - farOff(b))[0]!));
  Object.assign(foe, { x: own.x > 0 ? -EDGE.x : EDGE.x, z: own.z });
}

function driven(slot: Slot | Drive, tick: number, far: number, step: number): Intent[] {
  const own = { ...idle(tick), aim: 0, reach: far };
  const foe = { ...idle(tick), aim: Math.PI, reach: far };
  if (slot === "walk") {
    const turn = Math.max(0, tick - 90) * 0.035;
    own.moveX = Math.cos(turn);
    own.moveZ = Math.sin(turn);
  } else if (slot === "hurt" || slot === "fall" || slot === "flung") {
    if (tick >= FROM && tick < FROM + 60) foe.keys = KEY[slot === "flung" ? "b" : "attack"];
  } else if (slot === "break") {
    if (step === 0 && tick >= FROM && tick < FROM + 60) own.keys = KEY.attack;
  } else if (slot === "eat") {
    if (tick >= FROM && tick < FROM + 12 + step * 28) own.keys = KEY.attack;
  } else if (slot === "attack") {
    if (tick >= FROM && tick < FROM + 12 + step * 24) own.keys = KEY.attack;
  } else if (slot !== "idle" && tick === FROM) own.keys = KEY[slot];
  return [own, foe];
}

export class Match {
  readonly #bout: Bout;
  readonly #think: (world: Bout["world"], tick: number) => Intent[];
  was: Snapshot;
  now: Snapshot;

  private constructor(bout: Bout, think: (world: Bout["world"], tick: number) => Intent[]) {
    this.#bout = bout;
    this.#think = think;
    this.was = this.now = still(bout.world);
  }

  static of({ seed, heroes, temper = "keen" }: Card): Match {
    const seats = heroes.flatMap((team, side) =>
      team.map((hero) => ({ side: side as Side, hero, human: false })),
    );
    const minds = seats.map((_, n) => new Brain(seed * 31 + n, temper));
    return new Match(new Bout({ seed, seats }), (world, tick) =>
      minds.map((mind, n) => mind.think(world, world.heroes[n]!, tick & 0xffff)),
    );
  }

  static trial({ hero, slot, foe, mass, far, x, z, step = 0, clock = 0 }: Trial): Match {
    const seats = [
      { side: 0 as Side, hero, human: true },
      { side: 1 as Side, hero: foe, human: true },
    ];
    const bout = new Bout({ seed: 7, seats });
    const { world } = bout;
    Object.assign(world.flow, { phase: "day", clock });
    const place = (id: number, at: number, face: number) =>
      Object.assign(world.heroes[id]!, { x: at, z, face, mass, cap: mass, calm: 9999 });
    place(0, x, 0);
    place(1, x + far, Math.PI);
    if (slot === "fall") world.heroes[0]!.mass = 60;
    if (slot === "eat") atTable(bout);
    if (slot === "break") lastBlow(bout, x, step ? step / 100 : 0.002);
    return new Match(bout, (_, tick) => driven(slot, tick, far, step));
  }

  step(): readonly Cue[] {
    const { world } = this.#bout;
    this.was = this.now;
    this.#bout.step(this.#think(world, world.tick));
    this.now = still(world);
    return this.now.cues;
  }
}

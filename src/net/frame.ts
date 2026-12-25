import { CUE, FLOW, HERO, MARK, MOB, OWN, POST, SHOT, SOUP, ZONE } from "#/rules/index.ts";
import type { HeroState, OwnState, Side, Snapshot } from "#/rules/index.ts";
import { list, readCells, Reader, table, writeCells, Writer } from "#/wire/index.ts";

const HEROES = table(HERO);
const MOBS = table(MOB);
const SHOTS = table(SHOT);
const ZONES = table(ZONE);
const POSTS = table(POST);
const CUES = list(CUE);

const BLANK_FLOW: Snapshot["flow"] = {
  phase: "ready",
  clock: 0,
  winner: "none",
  share: 0,
  killsAka: 0,
  killsShiro: 0,
  hashi: "away",
  hashiSince: 0,
  hashiX: 0,
  hashiZ: 0,
  hashiFace: 0,
  hashiPrey: 0,
  hashiIn: 0,
  ladle: "away",
  ladleSide: 0,
  ladleSince: 0,
  ladleX: 0,
  ladleZ: 0,
  akuIn: 0,
};

const BLANK_OWN: OwnState = {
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
  pace: 0,
  tempo: 0,
  held: 0,
  rooted: 0,
  fired: false,
  wish: "none",
  wishLeft: 0,
  combo: 0,
  comboLeft: 0,
  offer1: "none",
  offer2: "none",
  offer3: "none",
};

export function blankOwn(): OwnState {
  return { ...BLANK_OWN };
}

export function blankSnapshot(): Snapshot {
  return {
    tick: 0,
    flow: { ...BLANK_FLOW },
    heroes: [],
    mobs: [],
    shots: [],
    zones: [],
    posts: [],
    soup: new Uint8Array(SOUP.cells * SOUP.cells),
    cues: [],
  };
}

function veil(hero: HeroState, side: Side, before: HeroState | undefined): HeroState {
  if (hero.side === side || !(hero.marks & MARK.unseen)) return hero;
  return before
    ? { ...hero, x: before.x, z: before.z, face: before.face, aimX: before.aimX, aimZ: before.aimZ }
    : { ...hero, x: 0, z: 0 };
}

function writeShared(out: Writer, now: Snapshot, old: Snapshot, side: Side): void {
  out.u32(now.tick);
  FLOW.writeChange(out, now.flow, old.flow);
  const heroes = now.heroes.map((hero) =>
    veil(
      hero,
      side,
      old.heroes.find((each) => each.id === hero.id),
    ),
  );
  HEROES.writeChange(out, heroes, old.heroes);
  MOBS.writeChange(out, now.mobs, old.mobs);
  SHOTS.writeChange(out, now.shots, old.shots);
  ZONES.writeChange(out, now.zones, old.zones);
  POSTS.writeChange(out, now.posts, old.posts);
  writeCells(out, now.soup, old.soup);
  CUES.write(out, now.cues.slice(0, 255));
}

function readShared(from: Reader, old: Snapshot): Snapshot {
  return {
    tick: from.u32(),
    flow: FLOW.readChange(from, old.flow),
    heroes: HEROES.readChange(from, old.heroes),
    mobs: MOBS.readChange(from, old.mobs),
    shots: SHOTS.readChange(from, old.shots),
    zones: ZONES.readChange(from, old.zones),
    posts: POSTS.readChange(from, old.posts),
    soup: readCells(from, old.soup),
    cues: CUES.read(from),
  };
}

export class SideFeed {
  readonly #side: Side;
  #base = blankSnapshot();

  constructor(side: Side) {
    this.#side = side;
  }

  next(world: Snapshot): Uint8Array {
    const out = new Writer();
    writeShared(out, world, this.#base, this.#side);
    const bytes = out.done();
    this.#base = readShared(new Reader(bytes), this.#base);
    return bytes;
  }

  whole(): Uint8Array {
    const out = new Writer();
    writeShared(out, { ...this.#base, cues: [] }, blankSnapshot(), this.#side);
    return out.done();
  }
}

export function packFrame(
  shared: Uint8Array,
  own: OwnState,
  base: OwnState,
): Uint8Array<ArrayBuffer> {
  const out = new Writer(shared.length + 64);
  out.u16(shared.length);
  out.bytes(shared);
  OWN.writeChange(out, own, base);
  return out.done();
}

export interface Frame {
  snapshot: Snapshot;
  own: OwnState;
}

export function readFrame(bytes: Uint8Array, base: Frame): Frame {
  const from = new Reader(bytes);
  const shared = new Reader(from.bytes(from.u16()));
  return { snapshot: readShared(shared, base.snapshot), own: OWN.readChange(from, base.own) };
}

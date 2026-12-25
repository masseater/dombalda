import {
  CREW,
  FLOW,
  HERO,
  LOTS,
  MOB,
  OWN,
  POST,
  POST_IDS,
  SCRAP,
  TRAIN,
  ZONE,
} from "#/rules/index.ts";
import type { Cue, HeroState, OwnState, Side, Snapshot } from "#/rules/index.ts";
import { readCells, Rows, writeCells } from "#/wire/index.ts";
import type { Reader, Writer } from "#/wire/index.ts";

const EMPTY = new Uint8Array(LOTS.length);
const SEQ = OWN.place("seq");
const PHASE = FLOW.place("phase");
const cells = new Uint8Array(EMPTY.length);

export interface Played extends Snapshot {
  heroes: (HeroState & OwnState)[];
}

function alike(a: Uint8Array, b: Uint8Array): boolean {
  for (let at = 0; at < a.length; at++) if (a[at] !== b[at]) return false;
  return true;
}

function shared(now: Uint8Array, before: Uint8Array): Uint8Array {
  return alike(now, before) ? before : now.slice();
}

export class Sheet {
  tick = 0;
  at = 0;
  town: Uint8Array = EMPTY;
  cues: readonly Cue[] = [];
  readonly flow = new Uint32Array(FLOW.size);
  readonly heroes = new Rows(HERO);
  readonly mobs = new Rows(MOB);
  readonly scraps = new Rows(SCRAP);
  readonly zones = new Rows(ZONE);
  readonly posts = new Rows(POST);
  readonly trains = new Rows(TRAIN);
  readonly owns = new Uint32Array(OWN.size * CREW * 2);
  #seen: Snapshot | undefined;

  fill(world: Played, at: number, side: Side, before: Sheet): void {
    this.tick = world.tick;
    this.at = at;
    this.town = shared(world.town, before.town);
    this.cues = world.cues;
    FLOW.pack(world.flow, this.flow, 0);
    this.heroes.fill(world.heroes);
    this.mobs.fill(world.mobs);
    this.scraps.fill(world.scraps);
    this.zones.fill(world.zones);
    this.posts.fill(world.posts);
    this.trains.fill(world.trains);
    for (const [n, hero] of world.heroes.entries())
      if (hero.side === side) OWN.pack(hero, this.owns, n * OWN.size);
  }

  write(out: Writer, base: Sheet, seat: number): void {
    FLOW.writeChange(out, this.flow, 0, base.flow, 0);
    this.heroes.write(out, base.heroes);
    this.mobs.write(out, base.mobs);
    this.scraps.write(out, base.scraps);
    this.zones.write(out, base.zones);
    this.posts.write(out, base.posts);
    this.trains.write(out, base.trains);
    const own = seat * OWN.size;
    OWN.writeChange(out, this.owns, own, base.owns, own);
    writeCells(out, this.town, base.town);
  }

  read(from: Reader, base: Sheet, seat: number, latest: Sheet): void {
    FLOW.readChange(from, this.flow, 0, base.flow, 0);
    this.heroes.read(from, base.heroes);
    this.mobs.read(from, base.mobs);
    this.scraps.read(from, base.scraps);
    this.zones.read(from, base.zones);
    this.posts.read(from, base.posts);
    this.trains.read(from, base.trains);
    const own = seat * OWN.size;
    OWN.readChange(from, this.owns, own, base.owns, own);
    readCells(from, base.town, cells);
    this.town = shared(cells, latest.town);
    this.#seen = undefined;
    for (let n = 0; n < this.heroes.count; n++)
      if (this.heroes.id(n) !== n) throw new RangeError("巨獣の番号がずれている");
    for (let n = 0; n < this.posts.count; n++)
      if (this.posts.id(n) !== POST_IDS + n) throw new RangeError("塔の番号がずれている");
  }

  get over(): boolean {
    return FLOW.part(this.flow, 0, PHASE) === "over";
  }

  seq(seat: number): number {
    return this.owns[seat * OWN.size + SEQ]!;
  }

  own(seat: number, into?: object): OwnState {
    return OWN.unpack(this.owns, seat * OWN.size, into);
  }

  get snapshot(): Snapshot {
    return (this.#seen ??= this.#unpacked());
  }

  #unpacked(): Snapshot {
    const every = <T extends { id: number }>(rows: Rows<T>) =>
      Array.from({ length: rows.count }, (_, n) => rows.unpack(n));
    return {
      tick: this.tick,
      flow: FLOW.unpack(this.flow, 0),
      heroes: every(this.heroes),
      mobs: every(this.mobs),
      zones: every(this.zones),
      posts: every(this.posts),
      scraps: every(this.scraps),
      trains: every(this.trains),
      town: this.town,
      cues: [...this.cues],
    };
  }
}

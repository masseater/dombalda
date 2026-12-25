import {
  CREW,
  FLOW,
  HERO,
  MARK,
  MOB,
  OWN,
  POST,
  POST_IDS,
  SHOT,
  SOUP,
  ZONE,
} from "#/rules/index.ts";
import type { Cue, HeroState, OwnState, Side, Snapshot } from "#/rules/index.ts";
import { readCells, Rows, writeCells } from "#/wire/index.ts";
import type { Reader, Writer } from "#/wire/index.ts";

const EMPTY = new Uint8Array(SOUP.cells * SOUP.cells);
const HIDDEN = [
  HERO.place("x"),
  HERO.place("z"),
  HERO.place("face"),
  HERO.place("aimX"),
  HERO.place("aimZ"),
];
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

export class Sheet {
  tick = 0;
  at = 0;
  soup: Uint8Array = EMPTY;
  cues: readonly Cue[] = [];
  readonly flow = new Uint32Array(FLOW.size);
  readonly heroes = new Rows(HERO);
  readonly mobs = new Rows(MOB);
  readonly shots = new Rows(SHOT);
  readonly zones = new Rows(ZONE);
  readonly posts = new Rows(POST);
  readonly owns = new Uint32Array(OWN.size * CREW * 2);

  fill(world: Played, at: number, side: Side, before: Sheet): void {
    this.tick = world.tick;
    this.at = at;
    this.soup = world.soup;
    this.cues = world.cues;
    FLOW.pack(world.flow, this.flow, 0);
    this.heroes.fill(world.heroes);
    this.mobs.fill(world.mobs);
    this.shots.fill(world.shots);
    this.zones.fill(world.zones);
    this.posts.fill(world.posts);
    for (const [n, hero] of world.heroes.entries()) {
      if (hero.side === side) OWN.pack(hero, this.owns, n * OWN.size);
      else if (hero.marks & MARK.unseen) this.heroes.borrow(n, HIDDEN, before.heroes);
    }
  }

  write(out: Writer, base: Sheet, seat: number): void {
    FLOW.writeChange(out, this.flow, 0, base.flow, 0);
    this.heroes.write(out, base.heroes);
    this.mobs.write(out, base.mobs);
    this.shots.write(out, base.shots);
    this.zones.write(out, base.zones);
    this.posts.write(out, base.posts);
    const own = seat * OWN.size;
    OWN.writeChange(out, this.owns, own, base.owns, own);
    writeCells(out, this.soup, base.soup);
  }

  read(from: Reader, base: Sheet, seat: number, latest: Sheet): void {
    FLOW.readChange(from, this.flow, 0, base.flow, 0);
    this.heroes.read(from, base.heroes);
    this.mobs.read(from, base.mobs);
    this.shots.read(from, base.shots);
    this.zones.read(from, base.zones);
    this.posts.read(from, base.posts);
    const own = seat * OWN.size;
    OWN.readChange(from, this.owns, own, base.owns, own);
    readCells(from, base.soup, cells);
    this.soup = alike(cells, latest.soup) ? latest.soup : cells.slice();
    for (let n = 0; n < this.heroes.count; n++)
      if (this.heroes.id(n) !== n) throw new RangeError("具の番号がずれている");
    for (let n = 0; n < this.posts.count; n++)
      if (this.posts.id(n) !== POST_IDS + n) throw new RangeError("建物の番号がずれている");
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

  snapshot(): Snapshot {
    const every = <T extends { id: number }>(rows: Rows<T>) =>
      Array.from({ length: rows.count }, (_, n) => rows.unpack(n));
    return {
      tick: this.tick,
      flow: FLOW.unpack(this.flow, 0),
      heroes: every(this.heroes),
      mobs: every(this.mobs),
      shots: every(this.shots),
      zones: every(this.zones),
      posts: every(this.posts),
      soup: this.soup,
      cues: [...this.cues],
    };
  }
}

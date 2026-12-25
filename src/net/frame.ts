import { CREW, CUE } from "#/rules/index.ts";
import type { Cue, Side } from "#/rules/index.ts";
import { fixed, struct, u16, u32, u8, Writer } from "#/wire/index.ts";
import type { Reader, TypeOf } from "#/wire/index.ts";
import { OPCODE } from "./room.ts";
import type { Parcel } from "./room.ts";
import { Sheet } from "./sheet.ts";
import type { Played } from "./sheet.ts";

const SPAN = 64;
const PATIENCE = 30;
const blank = new Sheet();

const NOTE = struct({
  round: u8,
  echo: u16,
  kept: u8,
  missed: u8,
  settled: u8,
  early: fixed(1),
});
export type Note = TypeOf<typeof NOTE>;
const UNNOTED: Note = { round: 0, echo: 0, kept: 0xff, missed: 0, settled: 0xff, early: 0 };

const HEAD = struct({ seat: u8, tick: u32, at: u32, back: u8 });
export const FRAME = [NOTE.form, HEAD.form];

export interface Frame {
  readonly epoch: number;
  readonly sheet: Sheet;
  readonly seat: number;
  readonly newest: boolean;
  readonly note: Note;
}

class Ring {
  readonly #sheets = Array.from({ length: SPAN }, () => new Sheet());
  newest = 0;

  slot(tick: number): Sheet {
    return this.#sheets[tick % SPAN]!;
  }

  held(tick: number): Sheet | undefined {
    const sheet = this.slot(tick);
    return tick > 0 && sheet.tick === tick ? sheet : undefined;
  }
}

export class Feed {
  readonly #side: Side;
  readonly #ring = new Ring();
  readonly #out = new Writer(4096);

  constructor(side: Side) {
    this.#side = side;
  }

  put(world: Played, at: number): void {
    const before = this.#ring.held(world.tick - 1) ?? blank;
    this.#ring.slot(world.tick).fill(world, at, this.#side, before);
    this.#ring.newest = world.tick;
  }

  #writeCues(since: number, tick: number): void {
    const out = this.#out;
    const spot = out.blank(1);
    let count = 0;
    for (let past = Math.max(since + 1, tick - SPAN + 1); past <= tick; past++)
      for (const cue of this.#ring.held(past)?.cues ?? []) {
        if (count === 255) break;
        cue.ago = tick - past;
        CUE.write(out, cue);
        count += 1;
      }
    out.put(spot, count);
  }

  pack(seat: number, note: Note, heard: number, since: number): Parcel {
    const now = this.#ring.held(this.#ring.newest)!;
    const back = now.tick - heard;
    const base = back > 0 && back < SPAN ? this.#ring.held(heard) : undefined;
    const out = this.#out;
    out.uint(1, OPCODE.frame);
    NOTE.write(out, note);
    HEAD.write(out, { seat, tick: now.tick, at: now.at, back: base ? back : 0 });
    now.write(out, base ?? blank, seat);
    this.#writeCues(base ? heard : since, now.tick);
    return out.done();
  }

  whole(seat: number): Parcel {
    return this.pack(seat, UNNOTED, 0, this.#ring.newest - 1);
  }
}

export class Shelf {
  #ring = new Ring();
  #epoch = 0;
  #round = 0;
  #refused = 0;

  get round(): number {
    return this.#round;
  }

  get newest(): number {
    return this.#ring.newest;
  }

  clear(): void {
    this.#ring = new Ring();
    this.#epoch += 1;
    this.#refused = 0;
  }

  read(from: Reader): Frame | undefined {
    this.#refused += 1;
    if (this.#refused > PATIENCE) this.clear();
    const frame = this.#decoded(from);
    if (frame) this.#refused = 0;
    return frame;
  }

  #decoded(from: Reader): Frame | undefined {
    const note = NOTE.read(from);
    const { seat, tick, at, back } = HEAD.read(from);
    if (seat >= CREW * 2) throw new RangeError("ない席");
    const turned = note.round !== this.#round;
    if (turned && this.newest > 0 && ((note.round - this.#round) & 0xff) > 127) return undefined;
    const ring = turned ? new Ring() : this.#ring;
    const { newest } = ring;
    const sheet = ring.slot(tick);
    const base = back === 0 ? blank : back < SPAN ? ring.held(tick - back) : undefined;
    if (ring.held(tick)) this.#refused = 0;
    if (!base || tick === 0 || sheet.tick === tick || tick <= newest - SPAN) return undefined;
    sheet.tick = 0;
    sheet.read(from, base, seat, ring.held(newest) ?? blank);
    const cues: Cue[] = [];
    for (let left = from.uint(1); left > 0; left--) {
      const cue = CUE.read(from);
      if (tick - cue.ago > newest) cues.push(cue);
    }
    if (from.left > 0) throw new RangeError("余りがある");
    sheet.cues = cues;
    sheet.at = at;
    sheet.tick = tick;
    if (tick > newest) ring.newest = tick;
    this.#ring = ring;
    this.#round = note.round;
    return { epoch: this.#epoch, sheet, seat, newest: tick > newest, note };
  }
}

import { ahead, ASK, GONE, OPCODE, parcelOf, ROOM, Shelf, writeOrder } from "#/net/index.ts";
import type { Ask, Frame, Gone, Link, Parcel, RoomCard, Visitor } from "#/net/index.ts";
import type { Intent } from "#/rules/index.ts";
import { readable, Writer } from "#/wire/index.ts";
import type { Reader } from "#/wire/index.ts";
import type { Host } from "./host.ts";

const QUIET = 90;
const UNHEARD = 40;

export class Guest implements Host, Visitor {
  readonly #clock: () => number;
  readonly #shelf = new Shelf();
  readonly #out = new Writer(512);
  #link: Link | undefined;
  #card: RoomCard | undefined;
  #why: Gone | undefined;
  #shown: { frame: Frame; at: number } | undefined;
  #unheard: Intent[] = [];
  #spoke = -QUIET;
  #delay = 0;
  #toRoom: (card: RoomCard) => void = () => {};
  #toFrame: (frame: Frame, at: number) => void = () => {};
  #toLink: (linked: boolean) => void = () => {};
  #toGone: (why: Gone) => void = () => {};
  #toSave: (save: Parcel) => void = () => {};

  constructor(clock: () => number = () => performance.now()) {
    this.#clock = clock;
  }

  get card(): RoomCard | undefined {
    return this.#card;
  }

  get tick(): number {
    return this.#shelf.newest;
  }

  onRoom(hear: (card: RoomCard) => void): void {
    this.#toRoom = hear;
    if (this.#card) hear(this.#card);
  }

  onFrame(hear: (frame: Frame, at: number) => void): void {
    this.#toFrame = hear;
    if (this.#shown) hear(this.#shown.frame, this.#shown.at);
  }

  onLink(hear: (linked: boolean) => void): void {
    this.#toLink = hear;
  }

  onGone(hear: (why: Gone) => void): void {
    this.#toGone = hear;
    if (this.#why) hear(this.#why);
  }

  onSave(hear: (save: Parcel) => void): void {
    this.#toSave = hear;
  }

  join(link: Link): void {
    this.#link = link;
    this.#shelf.clear();
    this.#shown = undefined;
    this.#unheard = [];
    this.#toLink(true);
  }

  lose(): void {
    this.#link = undefined;
    this.#toLink(false);
  }

  leave(why: Gone): void {
    this.#link = undefined;
    this.#why = why;
    this.#toGone(why);
  }

  hear(parcel: Parcel): void {
    readable(parcel, (from) => this.#told(from))?.();
  }

  #told(from: Reader): (() => void) | undefined {
    const code = from.uint(1);
    if (code === OPCODE.frame) {
      const frame = this.#shelf.read(from);
      return () => {
        if (frame) this.#show(frame);
        if (this.#clock() - this.#spoke >= QUIET) this.#speak();
      };
    }
    if (code === OPCODE.room) {
      const card = ROOM.read(from);
      return () => {
        if (!card.seats[card.you]) return;
        this.#card = card;
        if (card.stage === "gather") this.#shown = undefined;
        this.#toRoom(card);
      };
    }
    if (code === OPCODE.save) {
      const save = from.bytes(from.left).slice();
      return () => {
        this.#toSave(save);
      };
    }
    if (code !== OPCODE.gone) return undefined;
    const why = GONE[from.uint(1)] ?? "left";
    return () => {
      this.leave(why);
    };
  }

  #show(frame: Frame): void {
    const now = this.#clock();
    if (frame.newest) {
      this.#shown = { frame, at: now };
      this.#measure(frame, now);
      const seq = frame.sheet.seq(frame.seat);
      const heard = this.#unheard.findIndex((intent) => ahead(intent.seq, seq) > 0);
      this.#unheard.splice(0, heard < 0 ? this.#unheard.length : heard);
    }
    this.#toFrame(frame, now);
  }

  #measure({ note }: Frame, now: number): void {
    if (note.kept === 0xff) return;
    const spent = (Math.round(now) - note.echo - note.kept) & 0xffff;
    if (spent > 10_000) return;
    this.#delay += (spent - this.#delay) * (this.#delay === 0 ? 1 : 0.1);
  }

  #speak(): void {
    const now = this.#clock();
    this.#spoke = now;
    this.#out.uint(1, OPCODE.order);
    const { round, newest: ack } = this.#shelf;
    writeOrder(this.#out, { round, ack, stamp: Math.round(now) & 0xffff }, this.#unheard);
    this.#link?.toss(this.#out.done());
  }

  ask(ask: Ask): void {
    this.#link?.send(parcelOf(OPCODE.ask, ASK, ask));
  }

  send(intent: Intent): void {
    this.#unheard.push(intent);
    if (this.#unheard.length > UNHEARD) this.#unheard.shift();
    this.#speak();
  }

  delay(): number {
    return this.#delay;
  }

  close(): void {
    this.#link?.close();
    this.#link = undefined;
  }
}

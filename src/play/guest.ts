import { blankOwn, blankSnapshot, OPCODE, readFrame } from "#/net/index.ts";
import type { Ask, Frame, Link, Parcel, RoomCard, Told, Visitor } from "#/net/index.ts";
import { INTENT, TICKS } from "#/rules/index.ts";
import type { Intent } from "#/rules/index.ts";
import { Reader, Writer } from "#/wire/index.ts";
import type { Host } from "./host.ts";

export class Guest implements Host, Visitor {
  readonly #clock: () => number;
  #link: Link | undefined;
  #card: RoomCard | undefined;
  #frame: Frame = { snapshot: blankSnapshot(), own: blankOwn() };
  #delay = 0;
  #toRoom: (card: RoomCard) => void = () => {};
  #toFrame: (frame: Frame, at: number) => void = () => {};
  #toLink: (linked: boolean) => void = () => {};
  #toGone: (why: string) => void = () => {};

  constructor(clock: () => number = () => performance.now()) {
    this.#clock = clock;
  }

  onRoom(hear: (card: RoomCard) => void): void {
    this.#toRoom = hear;
    if (this.#card) hear(this.#card);
  }

  onFrame(hear: (frame: Frame, at: number) => void): void {
    this.#toFrame = hear;
  }

  onLink(hear: (linked: boolean) => void): void {
    this.#toLink = hear;
  }

  onGone(hear: (why: string) => void): void {
    this.#toGone = hear;
  }

  join(link: Link): void {
    this.#link = link;
    this.#toLink(true);
  }

  lose(): void {
    this.#link = undefined;
    this.#toLink(false);
  }

  leave(why: string): void {
    this.#link = undefined;
    this.#toGone(why);
  }

  hear(parcel: Parcel): void {
    if (typeof parcel === "string") {
      const told = JSON.parse(parcel) as Told;
      if (told.kind === "gone") {
        this.leave(told.why);
        return;
      }
      this.#card = told;
      this.#toRoom(told);
      return;
    }
    if (parcel[0] === OPCODE.pong) {
      const spent = this.#clock() - new Reader(parcel.subarray(1)).u32();
      this.#delay += (spent - this.#delay) * (this.#delay === 0 ? 1 : 0.3);
      return;
    }
    if (parcel[0] === OPCODE.whole) this.#frame = { snapshot: blankSnapshot(), own: blankOwn() };
    this.#frame = readFrame(parcel.subarray(1), this.#frame);
    if (parcel[0] === OPCODE.frame) this.#toFrame(this.#frame, this.#clock());
  }

  ask(ask: Ask): void {
    this.#link?.send(JSON.stringify(ask));
  }

  send(intent: Intent): void {
    const out = new Writer(16);
    out.u8(OPCODE.intent);
    INTENT.write(out, intent);
    this.#link?.send(out.done());
    if (intent.seq % TICKS === 0) this.#ping();
  }

  #ping(): void {
    const out = new Writer(8);
    out.u8(OPCODE.ping);
    out.u32(Math.round(this.#clock()) >>> 0);
    this.#link?.send(out.done());
  }

  delay(): number {
    return this.#delay;
  }

  close(): void {
    this.#link?.close();
    this.#link = undefined;
  }
}

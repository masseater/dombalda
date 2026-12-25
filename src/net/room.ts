import { CREW, HEROES, SIDES, TALLY, TEMPERS } from "#/rules/index.ts";
import {
  choice,
  flag,
  list,
  readable,
  struct,
  text,
  u32,
  u8,
  union,
  Writer,
} from "#/wire/index.ts";
import type { Codec, TypeOf } from "#/wire/index.ts";

export const OPCODE = { knock: 1, gone: 2, room: 3, ask: 4, order: 5, frame: 6, save: 7 } as const;

export const GONE = [
  "typo",
  "unknown",
  "full",
  "over",
  "left",
  "relay",
  "blocked",
  "version",
] as const;
export type Gone = (typeof GONE)[number];

const KNOCK = struct({ edition: u32, token: text(36) });
export type Knock = TypeOf<typeof KNOCK>;

const NAME = text(12);

const SEAT = struct({
  id: u8,
  side: choice(SIDES),
  hero: choice(HEROES),
  name: NAME,
  human: flag,
  ready: flag,
  linked: flag,
});
export type SeatCard = TypeOf<typeof SEAT>;

const STAGES = ["gather", "play", "over"] as const;
export type Stage = (typeof STAGES)[number];

export const ROOM = struct({
  stage: choice(STAGES),
  temper: choice(TEMPERS),
  you: u8,
  host: u8,
  seats: list(SEAT, CREW * 2),
  held: flag,
  bill: list(TALLY, CREW * 2),
});
export type RoomCard = TypeOf<typeof ROOM>;

export const ASK = union({
  hero: struct({ hero: choice(HEROES) }),
  side: struct({}),
  temper: struct({ temper: choice(TEMPERS) }),
  ready: struct({}),
  again: struct({}),
  hold: struct({ on: flag }),
  name: struct({ name: NAME }),
  leave: struct({}),
});
export type Ask = TypeOf<typeof ASK>;

export type Parcel = Uint8Array<ArrayBuffer>;

export function parcelOf<T>(code: number, codec: Codec<T>, value: T): Parcel {
  const out = new Writer(128);
  out.uint(1, code);
  codec.write(out, value);
  return out.done();
}

export function saveIn(pressed: Parcel): Parcel {
  const parcel = new Uint8Array(1 + pressed.length);
  parcel[0] = OPCODE.save;
  parcel.set(pressed, 1);
  return parcel;
}

export function goneFor(why: Gone): Parcel {
  return Uint8Array.of(OPCODE.gone, GONE.indexOf(why));
}

export function knockWith(knock: Knock): Parcel {
  return parcelOf(OPCODE.knock, KNOCK, knock);
}

export function knockIn(parcel: Parcel): Knock | undefined {
  return readable(parcel, (from) => {
    if (from.uint(1) !== OPCODE.knock) return undefined;
    const knock = KNOCK.read(from);
    from.bytes(from.left);
    return knock;
  });
}

export interface Link {
  send(parcel: Parcel): void;
  toss(parcel: Parcel): void;
  close(): void;
}

export interface Ear {
  readonly hear: (parcel: Parcel) => void;
  readonly leave: () => void;
}

export interface Visitor {
  join(link: Link): void;
  hear(parcel: Parcel): void;
  lose(): void;
  leave(why: Gone): void;
}

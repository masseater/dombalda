import type { HeroId, Side, Tally, TemperId } from "#/rules/index.ts";

export const OPCODE = { intent: 1, ping: 2, frame: 3, pong: 4, whole: 5 } as const;

export interface SeatCard {
  id: number;
  side: Side;
  hero: HeroId;
  name: string;
  human: boolean;
  ready: boolean;
  linked: boolean;
}

export type Stage = "gather" | "play" | "over";

export interface RoomCard {
  kind: "room";
  stage: Stage;
  temper: TemperId;
  you: number;
  host: number;
  seats: SeatCard[];
  held: boolean;
  bill: readonly Tally[];
}

export type Ask =
  | { kind: "hero"; hero: HeroId }
  | { kind: "side" }
  | { kind: "temper"; temper: TemperId }
  | { kind: "ready" }
  | { kind: "again" }
  | { kind: "hold"; on: boolean }
  | { kind: "name"; name: string };

export type Told = RoomCard | { kind: "gone"; why: string };

export type Parcel = string | Uint8Array<ArrayBuffer>;

export interface Link {
  send(parcel: Parcel): void;
  close(): void;
}

export interface Ear {
  hear(parcel: Parcel): void;
  leave(): void;
}

export interface Visitor {
  join(link: Link): void;
  hear(parcel: Parcel): void;
  lose(): void;
  leave(why: string): void;
}

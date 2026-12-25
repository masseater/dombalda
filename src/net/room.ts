import type { ArenaId, HeroId, Side } from "#/rules/index.ts";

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
  arena: ArenaId;
  code: string;
  you: number;
  left: number;
  seats: SeatCard[];
}

export type Ask =
  | { kind: "hero"; hero: HeroId }
  | { kind: "ready" }
  | { kind: "name"; name: string };

export type Told = RoomCard | { kind: "gone"; why: string };

export interface Ticket {
  table: string;
  token: string;
}

export interface Want {
  mode: "quick" | "solo" | "room";
  code?: string;
}

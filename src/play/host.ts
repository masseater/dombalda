import type { Ask, Frame, RoomCard } from "#/net/index.ts";
import type { Intent } from "#/rules/index.ts";

export interface Host {
  onRoom(hear: (card: RoomCard) => void): void;
  onFrame(hear: (frame: Frame, at: number) => void): void;
  onLink(hear: (linked: boolean) => void): void;
  onGone(hear: (why: string) => void): void;
  ask(ask: Ask): void;
  send(intent: Intent): void;
  delay(): number;
  close(): void;
}

import type { Frame, RoomCard } from "#/net/index.ts";
import type { HeroId, Intent } from "#/rules/index.ts";

export interface Host {
  onRoom(hear: (card: RoomCard) => void): void;
  onFrame(hear: (frame: Frame, at: number) => void): void;
  onGone(hear: (why: string) => void): void;
  choose(hero: HeroId): void;
  ready(): void;
  name(name: string): void;
  send(intent: Intent): void;
  delay(): number;
  close(): void;
}

export abstract class Teller {
  protected card: RoomCard | undefined;
  protected toRoom: (card: RoomCard) => void = () => {};
  protected toFrame: (frame: Frame, at: number) => void = () => {};
  protected toGone: (why: string) => void = () => {};

  onRoom(hear: (card: RoomCard) => void): void {
    this.toRoom = hear;
    if (this.card) hear(this.card);
  }

  onFrame(hear: (frame: Frame, at: number) => void): void {
    this.toFrame = hear;
  }

  onGone(hear: (why: string) => void): void {
    this.toGone = hear;
  }
}

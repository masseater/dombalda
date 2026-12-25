import { Screening, Session } from "#/play/index.ts";
import { AKA, idle } from "#/rules/index.ts";
import type { HeroId, Side } from "#/rules/index.ts";
import type { Shown } from "./shown.ts";

export interface Match {
  seed: number;
  heroes: readonly [readonly HeroId[], readonly HeroId[]];
  you: number;
}

export class Broadcast implements Shown {
  readonly session: Session;
  readonly side: Side;
  readonly #screening: Screening;

  constructor({ seed, heroes, you }: Match) {
    this.#screening = new Screening({ seed, temper: "keen", cast: heroes.flat() }, you);
    let session: Session | undefined;
    let side: Side = AKA;
    this.#screening.host.onRoom((card) => {
      side = card.seats[card.you]!.side;
      session = new Session(this.#screening.host, card, () => idle());
    });
    this.session = session!;
    this.side = side;
  }

  beat(now: number): void {
    this.#screening.beat(now);
  }
}

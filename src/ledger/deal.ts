import { CREW, diceOf, HEROES, SIDES } from "#/rules/index.ts";
import type { HeroId, Side, TemperId } from "#/rules/index.ts";

export type Wits = TemperId | "novice";

export interface Card {
  seed: number;
  seats: readonly { side: Side; hero: HeroId; wits: Wits; human: boolean }[];
  blind: boolean;
}

export interface Deal {
  count: number;
  from: number;
  crew: readonly Wits[];
  rivals: readonly Wits[];
  blind: boolean;
}

export function cardsOf({ count, from, crew, rivals, blind }: Deal): Card[] {
  return Array.from({ length: count }, (_, at) => {
    const pair = Math.floor(at / 2);
    const dice = diceOf(from + pair * 7919);
    const teams = [dice.draw(HEROES, CREW), dice.draw(HEROES, CREW)];
    const swapped = at % 2 === 1;
    const wits = [crew, rivals];
    if (swapped) {
      teams.reverse();
      wits.reverse();
    }
    return {
      seed: from + at,
      blind,
      seats: SIDES.flatMap((side) =>
        teams[side]!.map((hero, order) => {
          const mind = wits[side]![order % wits[side]!.length]!;
          return { side, hero, wits: mind, human: mind === "novice" };
        }),
      ),
    };
  });
}

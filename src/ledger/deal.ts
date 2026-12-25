import { mateOf } from "#/brains/index.ts";
import type { Wit } from "#/brains/index.ts";
import { AKA, CREW, diceOf, HEROES, SHIRO, SIDES } from "#/rules/index.ts";
import type { HeroId, Side } from "#/rules/index.ts";

export type Wits = Wit | "novice";
export type Role = Wits | "mate";

export interface Card {
  seed: number;
  crew: Side;
  seats: readonly { side: Side; hero: HeroId; wits: Wits; human: boolean }[];
  blind: boolean;
}

export interface Deal {
  count: number;
  from: number;
  crew: readonly Role[];
  rivals: readonly Wits[];
  blind: boolean;
}

function witsOf(role: Role, rivals: readonly Wits[]): Wits {
  const [against = "plain"] = rivals;
  if (role !== "mate") return role;
  return against === "novice" || against === "aide" ? "plain" : mateOf(against);
}

export function cardsOf({ count, from, crew, rivals, blind }: Deal): Card[] {
  return Array.from({ length: count }, (_, at) => {
    const pair = Math.floor(at / 2);
    const dice = diceOf(from + pair * 7919);
    const teams = [dice.draw(HEROES, CREW), dice.draw(HEROES, CREW)];
    const swapped = at % 2 === 1;
    const wits = [crew.map((role) => witsOf(role, rivals)), rivals];
    if (swapped) {
      teams.reverse();
      wits.reverse();
    }
    return {
      seed: from + at,
      crew: swapped ? SHIRO : AKA,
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

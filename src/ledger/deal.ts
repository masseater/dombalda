import { CREW, diceOf, HEROES } from "#/rules/index.ts";
import type { HeroId, TemperId } from "#/rules/index.ts";

export type Wits = TemperId | "novice";

export interface Deal {
  seed: number;
  crews: readonly (readonly HeroId[])[];
  wits: readonly Wits[];
}

export interface Order {
  count: number;
  from: number;
  crews: "each" | "any" | readonly (readonly HeroId[])[];
  wits: readonly Wits[];
}

export function dealt({ count, from, crews, wits }: Order): Deal[] {
  const [own, foes] = [wits.slice(0, CREW), wits.slice(CREW)];
  return Array.from({ length: count }, (_, at) => {
    const dice = diceOf(from + Math.floor(at / 2));
    const drawn = () =>
      crews === "any"
        ? Array.from({ length: CREW }, () => dice.pick(HEROES))
        : dice.draw(HEROES, CREW);
    const sides = typeof crews === "string" ? [drawn(), drawn()] : crews;
    return at % 2
      ? { seed: from + at, crews: sides.toReversed(), wits: [...foes, ...own] }
      : { seed: from + at, crews: sides, wits };
  });
}

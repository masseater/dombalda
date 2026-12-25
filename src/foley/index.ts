import type { Dish } from "./brew.ts";
import { CLERK } from "./clerk.ts";
import { COUNTER } from "./counter.ts";
import { HEROES } from "./heroes.ts";
import { FIGHT, TALE } from "./pot.ts";

export { brewed } from "./brew.ts";

const heroes = Object.fromEntries(
  Object.entries(HEROES).flatMap(([hero, { swings, hurts, a, b, ult }]) => [
    ...swings.map((made, turn) => [[hero, "Swing", turn].join(""), made] as const),
    ...hurts.map((made, turn) => [[hero, "Hurt", turn].join(""), made] as const),
    [[hero, "A"].join(""), a] as const,
    [[hero, "B"].join(""), b] as const,
    [[hero, "Ult"].join(""), ult] as const,
  ]),
);

export const MENUS: Record<string, Record<string, Dish>> = {
  counter: COUNTER,
  clerk: CLERK,
  foley: { ...heroes, ...FIGHT, ...TALE },
};

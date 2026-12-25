import { brewed, MENUS } from "#/foley/index.ts";
import { samples } from "#/studio/index.ts";
import type { Wave } from "#/studio/index.ts";
import { strung, tidy } from "./string.ts";

export { MENUS };

export interface Spot {
  at: number;
  secs: number;
}

const GAP = 0.05;

export function platter(disc: string): { wave: Wave; spots: Record<string, Spot> } {
  const dishes = Object.entries(MENUS[disc]!).map(([name, dish]) => ({ name, data: brewed(dish) }));
  const { wave, spots } = strung(
    dishes.map(({ data }) => [data, data] as const),
    GAP,
  );
  return {
    wave,
    spots: Object.fromEntries(
      dishes.map(({ name, data }, turn) => [
        name,
        { at: tidy(spots[turn]!), secs: tidy(data.length / samples(1)) },
      ]),
    ),
  };
}

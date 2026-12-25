import { diceOf, POT } from "#/rules/index.ts";
import { Soup } from "./soup.ts";
import type { World } from "./world.ts";

export type StoredWorld = Omit<World, "arena" | "dice" | "field" | "soup" | "cues"> & {
  roll: number;
  stain: string;
};

export function stored({ dice, field, ...world }: World): StoredWorld {
  const { arena: _arena, soup: _soup, cues: _cues, ...rest } = world;
  return { ...rest, roll: dice.state, stain: field.stain() };
}

export function restored({ roll, stain, ...rest }: StoredWorld): World {
  const field = new Soup(POT, stain);
  return { ...rest, arena: POT, dice: diceOf(roll), field, soup: field.pack(), cues: [] };
}

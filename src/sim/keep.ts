import { diceOf, LOTS } from "#/rules/index.ts";
import type { World } from "./world.ts";

export type StoredWorld = Omit<World, "dice" | "town" | "cues"> & { roll: number };

export function stored({ dice, town: _town, cues: _cues, ...rest }: World): StoredWorld {
  return { ...rest, roll: dice.state };
}

export function restored({ roll, ...rest }: StoredWorld): World {
  const town = Uint8Array.from(rest.lots, (hp, id) =>
    hp <= 0 ? 0 : Math.max(1, Math.round((hp / LOTS[id]!.hp) * 255)),
  );
  return { ...rest, dice: diceOf(roll), town, cues: [] };
}

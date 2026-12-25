import { Brain } from "#/brains/index.ts";
import type { Intent, Side } from "#/rules/index.ts";
import { Bout } from "#/sim/index.ts";
import type { Deal } from "./deal.ts";
import { novice } from "./novice.ts";
import { Witness } from "./witness.ts";
import type { Game } from "./witness.ts";

export function played(deal: Deal): Game {
  const seats = deal.crews.flatMap((crew, side) =>
    crew.map((hero) => ({ side: side as Side, hero, human: false })),
  );
  const bout = new Bout({ seed: deal.seed, seats });
  const { world } = bout;
  const minds = deal.wits.map((wits, id) => {
    if (wits === "novice") return novice;
    const brain = new Brain(deal.seed * 31 + id, wits);
    return brain.think.bind(brain);
  });
  const witness = new Witness(deal, world);
  while (world.flow.phase !== "over") {
    const intents: Intent[] = world.heroes.map((hero, id) =>
      minds[id]!(world, hero, world.tick & 0xffff),
    );
    bout.step(intents);
    witness.see(world);
  }
  return witness.told(world);
}

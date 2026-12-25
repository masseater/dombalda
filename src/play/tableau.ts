import { AKA, POT } from "#/rules/index.ts";
import type { Act, HeroId, MobState, Side } from "#/rules/index.ts";
import { createWorld } from "#/sim/index.ts";
import type { Scene } from "./session.ts";

export interface Pose {
  hero: HeroId;
  side: Side;
  x: number;
  z: number;
  face: number;
  done: number;
  act?: Act;
  step?: number;
  since?: number;
}

export class Tableau {
  readonly #world = createWorld({ seed: 3, seats: [] });
  readonly #model = createWorld({
    seed: 3,
    seats: [{ side: AKA, hero: "ebi", human: false }],
  }).heroes[0]!;

  at(tick: number, poses: readonly Pose[], mobs: MobState[] = []): Scene {
    return {
      ...this.#world,
      arena: POT,
      tick,
      you: 0,
      me: undefined,
      cues: [],
      mobs,
      heroes: poses.map((pose, id) => ({
        ...this.#model,
        ...pose,
        id,
        act: pose.act ?? "none",
        step: pose.step ?? 0,
        since: pose.since ?? 0,
      })),
    };
  }
}

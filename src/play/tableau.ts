import { AKA, arenaOf } from "#/rules/index.ts";
import type { Act, ArenaId, HeroId, MobState, Side } from "#/rules/index.ts";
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
  readonly #arena: ArenaId;
  readonly #world;
  readonly #model;

  constructor(arena: ArenaId) {
    this.#arena = arena;
    this.#world = createWorld({ arena, seed: 3, seats: [] });
    this.#model = createWorld({
      arena,
      seed: 3,
      seats: [{ side: AKA, hero: "ebi", human: false }],
    }).heroes[0]!;
  }

  at(tick: number, poses: readonly Pose[], mobs: MobState[] = []): Scene {
    return {
      ...this.#world,
      arena: arenaOf(this.#arena),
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

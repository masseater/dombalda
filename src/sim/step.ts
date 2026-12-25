import { DAY, FLOW_RULE, TICK, ticks } from "#/rules/index.ts";
import type { Intent, Phase } from "#/rules/index.ts";
import type { BodyVerbs } from "./body.ts";
import { stepGrowth } from "./growth.ts";
import { stepHeroes } from "./heroes.ts";
import { restored } from "./keep.ts";
import type { StoredWorld } from "./keep.ts";
import { stepFuses } from "./lots.ts";
import { stepMobs } from "./mobs.ts";
import { stepPosts } from "./posts.ts";
import { stepScraps } from "./scraps.ts";
import { stepTrains } from "./trains.ts";
import { verbsOf } from "./verbs.ts";
import { createWorld, cue } from "./world.ts";
import type { Setup, World } from "./world.ts";
import { stepZones } from "./zones.ts";

function enter(world: World, phase: Phase): void {
  world.flow.phase = phase;
  cue(world, { kind: "phase", ago: 0, phase });
}

function standing(world: World, side: number): number {
  return world.posts.reduce((sum, post) => sum + (post.side === side ? post.hp : 0), 0);
}

function judge(world: World): void {
  const { flow } = world;
  if (flow.phase === "day" && flow.clock >= DAY.dusk) enter(world, "dusk");
  if (flow.phase === "dusk" && flow.clock >= DAY.night) enter(world, "night");
  if (flow.winner === "none" && flow.clock >= DAY.end) {
    const lead = standing(world, 0) - standing(world, 1) || flow.killsAka - flow.killsAo;
    flow.winner = lead > 0 ? "aka" : lead < 0 ? "ao" : "draw";
  }
  if (flow.winner !== "none") enter(world, "over");
}

export class Bout {
  readonly world: World;
  readonly #verbs: BodyVerbs;

  constructor(start: Setup | StoredWorld) {
    this.world = "seats" in start ? createWorld(start) : restored(start);
    this.#verbs = verbsOf(this.world);
  }

  step(intents: readonly Intent[]): void {
    const world = this.world;
    world.cues = [];
    world.tick += 1;
    if (world.flow.phase === "ready") {
      if (world.tick >= ticks(FLOW_RULE.ready)) {
        world.nextWave += world.tick;
        enter(world, "day");
      }
      return;
    }
    if (world.flow.phase === "over") return;
    world.flow.clock += TICK;
    stepHeroes(world, intents, this.#verbs);
    stepZones(world);
    stepFuses(world);
    stepMobs(world);
    stepPosts(world);
    stepTrains(world);
    stepScraps(world);
    stepGrowth(world);
    judge(world);
  }
}

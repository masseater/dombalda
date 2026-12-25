import { FLOW_RULE, HASHI_RULE, SOUP, TICK, ticks } from "#/rules/index.ts";
import type { Intent, Phase } from "#/rules/index.ts";
import type { BodyVerbs } from "./body.ts";
import { paintHeroes, stepHeroes } from "./heroes.ts";
import { stepAku } from "./aku.ts";
import { stepHashi } from "./hashi.ts";
import { restored } from "./keep.ts";
import type { StoredWorld } from "./keep.ts";
import { stepLadle } from "./ladle.ts";
import { paintMobs, stepMobs } from "./mobs.ts";
import { paintPosts, stepPosts } from "./posts.ts";
import { stepShots } from "./shots.ts";
import { verbsOf } from "./verbs.ts";
import { createWorld, cue } from "./world.ts";
import type { Setup, World } from "./world.ts";
import { stepZones } from "./zones.ts";

function enter(world: World, phase: Phase): void {
  world.flow.phase = phase;
  cue(world, { kind: "phase", ago: 0, phase });
}

function simmer(world: World): void {
  world.soupTurn += 1;
  if (world.soupTurn < SOUP.every) return;
  world.soupTurn = 0;
  const secs = SOUP.every * TICK;
  world.field.settle(secs);
  paintMobs(world, secs);
  paintHeroes(world, secs);
  paintPosts(world, secs);
  world.soup = world.field.pack();
  world.flow.share = world.field.share();
}

function judge(world: World): void {
  const flow = world.flow;
  if (flow.phase === "over") return;
  if (flow.phase === "boil" && flow.clock >= world.arena.times.shime) {
    world.nextAku = Math.min(world.nextAku, world.tick);
    world.nextHashi = Math.max(world.nextHashi, world.tick + ticks(HASHI_RULE.hush));
    for (const hero of world.heroes)
      if (hero.outLeft === 0) hero.hp = hero.hpMax;
      else if (!hero.grabbed) hero.outLeft = 1;
    for (const post of world.posts) post.shut = false;
    enter(world, "shime");
  }
  if (flow.winner === "none" && flow.clock >= world.arena.times.end) {
    const red = flow.share - 0.5;
    const kills = flow.killsAka - flow.killsShiro;
    flow.winner =
      Math.abs(red) > 0.004
        ? red > 0
          ? "aka"
          : "shiro"
        : kills !== 0
          ? kills > 0
            ? "aka"
            : "shiro"
          : "draw";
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
      world.flow.clock = 0;
      if (world.tick >= ticks(FLOW_RULE.ready)) {
        world.nextWave += world.tick;
        world.nextHashi += world.tick;
        world.nextAku += world.tick;
        enter(world, "boil");
      }
      return;
    }
    if (world.flow.phase === "over") return;
    world.flow.clock += TICK;
    stepHeroes(world, intents, this.#verbs);
    stepAku(world);
    stepMobs(world);
    stepPosts(world);
    stepShots(world);
    stepZones(world);
    stepHashi(world);
    stepLadle(world);
    simmer(world);
    judge(world);
  }
}

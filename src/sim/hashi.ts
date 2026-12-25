import { gap } from "#/math.ts";
import {
  HASHI_RULE,
  HERO_BODY,
  LEVELS,
  NOBODY,
  rival,
  SOUP,
  TICK,
  ticks,
  WILD,
} from "#/rules/index.ts";
import { cheapen, hurtPost, reward } from "./combat.ts";
import { interrupt } from "./body.ts";
import { alive, cue, reachable } from "./world.ts";
import type { Hero, World } from "./world.ts";

function tell(world: World): void {
  const flow = world.flow;
  cue(world, {
    kind: "hashi",
    ago: 0,
    stage: flow.hashi,
    prey: flow.hashiPrey,
    x: flow.hashiX,
    z: flow.hashiZ,
  });
}

function turnTo(world: World, stage: World["flow"]["hashi"]): void {
  world.flow.hashi = stage;
  world.flow.hashiSince = 0;
  tell(world);
}

function dearest(world: World): Hero | undefined {
  const known = world.heroes.filter(alive);
  const most = Math.max(...known.map((hero) => hero.price));
  const equals = known.filter((hero) => hero.price === most);
  return equals.length > 1 ? world.dice.pick(equals) : equals[0];
}

function snap(world: World): void {
  const flow = world.flow;
  const caught = (x: number, z: number, radius: number) =>
    gap(x, z, flow.hashiX, flow.hashiZ) <= HASHI_RULE.size + radius;
  flow.hashiPrey = NOBODY;
  for (const hero of world.heroes) {
    if (!reachable(hero) || !caught(hero.x, hero.z, HERO_BODY.radius * 0.5)) continue;
    interrupt(hero);
    hero.grabbed = true;
    hero.outLeft = ticks(HASHI_RULE.out);
    hero.rush = 0;
    hero.hopSpan = 0;
    hero.lift = 0;
    hero.burnLeft = 0;
    hero.wrongs.clear();
    cheapen(hero);
    reward(world, rival(hero.side), hero.x, hero.z, LEVELS.hashi);
    cue(world, {
      kind: "splash",
      ago: 0,
      side: rival(hero.side),
      x: hero.x,
      z: hero.z,
      size: SOUP.fall,
    });
    world.field.paint(rival(hero.side), hero.x, hero.z, SOUP.fall, 1);
    if (flow.hashiPrey === NOBODY) flow.hashiPrey = hero.id;
  }
  for (const mob of world.mobs)
    if (mob.side !== WILD && caught(mob.x, mob.z, 0.5)) {
      mob.health = 0;
      cue(world, { kind: "pop", ago: 0, to: mob.id, x: mob.x, z: mob.z, side: mob.side });
    }
  for (const post of world.posts)
    if (post.post !== "naruto" && caught(post.x, post.z, 1.5))
      hurtPost(world, post, HASHI_RULE.bag, undefined, NOBODY, "none");
}

export function stepHashi(world: World): void {
  const flow = world.flow;
  flow.hashiSince += 1;
  if (flow.hashi === "away") {
    flow.hashiIn = Math.max(0, world.nextHashi - world.tick) * TICK;
    if (world.tick < world.nextHashi || flow.phase === "over") return;
    const prey = dearest(world);
    if (!prey) return;
    flow.hashiPrey = prey.id;
    flow.hashiX = prey.x + world.dice.between(-3, 3);
    flow.hashiZ = prey.z + world.dice.between(-3, 3);
    flow.hashiFace = world.dice.between(-0.6, 0.6);
    turnTo(world, "seek");
    return;
  }
  if (flow.hashi === "seek") {
    let prey = world.heroes[flow.hashiPrey];
    if (flow.hashiSince * TICK < HASHI_RULE.seek - HASHI_RULE.settled) {
      const next = dearest(world);
      if (next && next !== prey && (!prey || !alive(prey) || next.price > prey.price)) {
        prey = next;
        flow.hashiPrey = next.id;
        tell(world);
      }
    }
    if (prey && alive(prey)) {
      const far = gap(prey.x, prey.z, flow.hashiX, flow.hashiZ);
      const step = Math.min(far, HASHI_RULE.pace * TICK);
      if (far > 0.01) {
        flow.hashiX += ((prey.x - flow.hashiX) / far) * step;
        flow.hashiZ += ((prey.z - flow.hashiZ) / far) * step;
      }
    }
    const waited = flow.hashiSince * TICK;
    if (waited >= HASHI_RULE.seek) turnTo(world, "lock");
    return;
  }
  if (flow.hashi === "lock") {
    if (flow.hashiSince >= ticks(HASHI_RULE.lock)) {
      snap(world);
      turnTo(world, "snap");
    }
    return;
  }
  if (flow.hashi === "snap") {
    if (flow.hashiSince >= ticks(HASHI_RULE.snap)) turnTo(world, "lift");
    return;
  }
  if (flow.hashiSince >= ticks(HASHI_RULE.lift)) {
    world.nextHashi = world.tick + ticks(world.arena.times.hashiEvery);
    turnTo(world, "away");
  }
}

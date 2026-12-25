import { gap } from "#/math.ts";
import { AKU_RULE, LEVELS, MOB_BODY, TICK, ticks, WILD } from "#/rules/index.ts";
import { reward, spawnMob } from "./combat.ts";
import { pourFor } from "./ladle.ts";
import { cue, freshId, reachable } from "./world.ts";
import type { Hero, Mob, World } from "./world.ts";

const BODY = MOB_BODY.aku;

function preyOf(world: World): Hero | undefined {
  const home = world.arena.aku;
  let best: Hero | undefined;
  let near: number = BODY.sight;
  for (const hero of world.heroes) {
    if (!reachable(hero)) continue;
    const far = gap(hero.x, hero.z, home.x, home.z);
    if (far < near) {
      near = far;
      best = hero;
    }
  }
  return best;
}

function slam(world: World, beast: Mob, at: { x: number; z: number }): void {
  const area = { form: "disc", size: AKU_RULE.slam.size, wide: 0 } as const;
  world.zones.push({
    id: freshId(world),
    side: WILD,
    zone: "awa",
    form: area.form,
    by: beast.id,
    act: "none",
    x: at.x,
    z: at.z,
    face: 0,
    size: area.size,
    wide: area.wide,
    born: world.tick,
    arm: ticks(AKU_RULE.slam.arm),
    last: ticks(AKU_RULE.slam.arm),
    spec: {
      zone: "awa",
      area,
      arm: AKU_RULE.slam.arm,
      blow: { harm: BODY.harm, heavy: true, slow: { share: 0.3, secs: 1 } },
    },
    power: beast.power,
    prime: false,
  });
}

function rage(world: World, beast: Mob): void {
  beast.calm += 1;
  if (beast.calm > ticks(5) && beast.health < beast.healthMax) {
    beast.health = Math.min(beast.healthMax, beast.health + beast.healthMax * AKU_RULE.mend * TICK);
    beast.hp = beast.health / beast.healthMax;
  }
  if (beast.wait > 0) beast.wait -= 1;
  const prey = beast.calm < ticks(5) ? preyOf(world) : undefined;
  if (!prey || beast.wait > 0) return;
  beast.wait = ticks(BODY.every);
  beast.swings = (beast.swings + 1) & 0xff;
  slam(world, beast, prey);
}

function nextRise(world: World): number {
  const { akuEvery, akuShime, shime } = world.arena.times;
  if (world.flow.phase === "shime") return world.tick + ticks(akuShime);
  const left = shime - world.flow.clock;
  return world.tick + ticks(akuEvery > left - AKU_RULE.hush ? left + 1 : akuEvery);
}

export function stepAku(world: World): void {
  const flow = world.flow;
  const { x, z } = world.arena.aku;
  const beast = world.mobs.find((mob) => mob.mob === "aku");
  flow.akuIn = beast ? 0 : Math.max(0, world.nextAku - world.tick) * TICK;
  if (!beast) {
    if (world.tick < world.nextAku) return;
    spawnMob(world, WILD, 0, "aku", { x, z });
    cue(world, { kind: "aku", ago: 0, risen: true, side: 0, x, z });
    return;
  }
  if (beast.health > 0) {
    rage(world, beast);
    return;
  }
  world.nextAku = nextRise(world);
  reward(world, beast.last, x, z, LEVELS.aku);
  cue(world, { kind: "aku", ago: 0, risen: false, side: beast.last, x, z });
  pourFor(world, beast.last);
}

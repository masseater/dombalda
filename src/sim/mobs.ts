import { gap } from "#/math.ts";
import {
  HERO_BODY,
  MOB_BODY,
  MOB_IDS,
  NOBODY,
  POST_BODY,
  POST_IDS,
  SIDES,
  SOUP,
  TICK,
  ticks,
  trailOf,
  WAVES,
  WILD,
} from "#/rules/index.ts";
import type { Side } from "#/rules/index.ts";
import { hurtHero, hurtMob, hurtPost, spawnMob } from "./combat.ts";
import { cue, freshId, reachable } from "./world.ts";
import type { Mob, World } from "./world.ts";
import { settleOut } from "./body.ts";

function sendWave(world: World): void {
  world.wave += 1;
  const shime = world.flow.phase === "shime";
  const balls = WAVES.balls + (shime ? WAVES.shimeBalls : 0);
  const eggs = shime ? WAVES.shimeEggs : world.wave % WAVES.eggEvery === 0 ? 1 : 0;
  for (const side of SIDES) {
    const opened = world.posts.filter(
      (post) => post.side !== side && post.post === "bag" && post.hp <= 0,
    ).length;
    for (let lane = 0; lane < world.arena.lanes.length; lane++) {
      for (let at = 0; at < balls + eggs + opened; at++)
        world.spawns.push({
          tick: world.tick + ticks(at * WAVES.gapBetween),
          side,
          lane,
          mob: at < balls ? "ball" : "egg",
        });
    }
  }
  cue(world, { kind: "wave", ago: 0, number: world.wave });
}

function preyOf(world: World, mob: Mob): number {
  const body = MOB_BODY[mob.mob];
  let best = NOBODY;
  let near: number = body.sight;
  for (const foe of world.mobs) {
    if (foe.side === mob.side || foe.side === WILD || foe.health <= 0) continue;
    const far = gap(mob.x, mob.z, foe.x, foe.z);
    if (far < near) {
      near = far;
      best = foe.id;
    }
  }
  if (best !== NOBODY) return best;
  for (const post of world.posts) {
    if (post.side === mob.side || post.hp <= 0 || post.shut) continue;
    const far = gap(mob.x, mob.z, post.x, post.z) - POST_BODY[post.post].radius;
    if (far < near) {
      near = far;
      best = post.id;
    }
  }
  if (best !== NOBODY) return best;
  near = Math.min(near, 5.5);
  for (const hero of world.heroes) {
    if (hero.side === mob.side || !reachable(hero)) continue;
    const far = gap(mob.x, mob.z, hero.x, hero.z);
    if (far < near) {
      near = far;
      best = hero.id;
    }
  }
  return best;
}

interface Goal {
  x: number;
  z: number;
  radius: number;
  hit(harm: number, postHarm: number): void;
}

function goalOf(world: World, id: number, from: number): Goal | undefined {
  if (id === NOBODY) return undefined;
  if (id < POST_IDS) {
    const hero = world.heroes[id]!;
    if (!reachable(hero)) return undefined;
    return {
      x: hero.x,
      z: hero.z,
      radius: HERO_BODY.radius,
      hit: (harm) => {
        hurtHero(world, hero, harm, undefined, from, false, "none");
      },
    };
  }
  if (id < MOB_IDS) {
    const post = world.posts.find((each) => each.id === id);
    if (!post || post.hp <= 0 || post.shut) return undefined;
    return {
      x: post.x,
      z: post.z,
      radius: POST_BODY[post.post].radius,
      hit: (_, harm) => {
        hurtPost(world, post, harm, undefined, from, "none");
      },
    };
  }
  const foe = world.mobs.find((each) => each.id === id);
  if (!foe || foe.health <= 0) return undefined;
  return {
    x: foe.x,
    z: foe.z,
    radius: MOB_BODY[foe.mob].radius,
    hit: (harm) => {
      hurtMob(world, foe, harm, undefined);
    },
  };
}

interface Trooper extends Mob {
  side: Side;
}

function lob(world: World, mob: Trooper, harm: number): void {
  world.shots.push({
    id: freshId(world),
    side: mob.side,
    shot: "yolk",
    by: mob.id,
    act: "none",
    x: mob.x,
    z: mob.z,
    atX: mob.x,
    atZ: mob.z,
    face: 0,
    speed: 15,
    homing: true,
    born: world.tick,
    left: 99,
    radius: 0.4,
    blow: { harm },
    power: 1,
    to: mob.prey,
    pierce: false,
    paint: 0,
    struck: new Set(),
  });
}

function march(world: World, mob: Mob, x: number, z: number): void {
  const body = MOB_BODY[mob.mob];
  const far = gap(mob.x, mob.z, x, z);
  let dx = far > 0.01 ? (x - mob.x) / far : 0;
  let dz = far > 0.01 ? (z - mob.z) / far : 0;
  for (const other of world.mobs) {
    if (other === mob || other.health <= 0) continue;
    const apart = gap(mob.x, mob.z, other.x, other.z);
    const need = body.radius + MOB_BODY[other.mob].radius + 0.25;
    if (apart >= need) continue;
    const share = (need - apart) / need;
    dx += ((mob.x - other.x) / Math.max(apart, 0.05)) * share * 1.6;
    dz += ((mob.z - other.z) / Math.max(apart, 0.05)) * share * 1.6;
  }
  mob.x += dx * body.pace * TICK;
  mob.z += dz * body.pace * TICK;
  settleOut(world, mob, body.radius);
}

function drive(world: World, mob: Trooper): void {
  const body = MOB_BODY[mob.mob];
  if (mob.wait > 0) mob.wait -= 1;
  if ((world.tick + mob.id) % 8 === 0 && mob.windup === 0) mob.prey = preyOf(world, mob);
  const goal = goalOf(world, mob.prey, mob.id);
  if (!goal) {
    mob.prey = NOBODY;
    mob.windup = 0;
    const path = trailOf(world.arena, mob.lane, mob.side).points;
    const next = path[Math.min(mob.leg, path.length - 1)]!;
    if (gap(mob.x, mob.z, next.x, next.z) < 3 && mob.leg < path.length - 1) mob.leg += 1;
    march(world, mob, next.x, next.z);
    return;
  }
  const far = gap(mob.x, mob.z, goal.x, goal.z) - goal.radius - body.radius * 0.5;
  if (mob.windup > 0) {
    mob.windup -= 1;
    if (mob.windup > 0) return;
    const harm = body.harm * mob.power;
    const postHarm = body.postHarm * mob.power;
    if (mob.mob === "egg")
      lob(world, mob, mob.prey >= POST_IDS && mob.prey < MOB_IDS ? postHarm : harm);
    else if (far <= body.reach + 0.8) goal.hit(harm, postHarm);
    return;
  }
  if (far > body.reach) {
    march(world, mob, goal.x, goal.z);
    return;
  }
  if (mob.wait === 0) {
    mob.wait = ticks(body.every);
    mob.windup = ticks(body.windup);
    mob.swings = (mob.swings + 1) & 0xff;
  } else march(world, mob, mob.x, mob.z);
}

function trooping(mob: Mob): mob is Trooper {
  return mob.side !== WILD;
}

export function stepMobs(world: World): void {
  if (world.tick >= world.nextWave && world.flow.phase !== "over") {
    world.nextWave = world.tick + ticks(world.arena.times.waveEvery);
    sendWave(world);
  }
  world.spawns = world.spawns.filter((spawn) => {
    if (spawn.tick > world.tick) return true;
    const from = trailOf(world.arena, spawn.lane, spawn.side).at(4);
    spawnMob(world, spawn.side, spawn.lane, spawn.mob, {
      x: from.x + world.dice.between(-0.6, 0.6),
      z: from.z + world.dice.between(-0.6, 0.6),
    });
    return false;
  });
  for (const mob of world.mobs) if (mob.health > 0 && trooping(mob)) drive(world, mob);
  world.mobs = world.mobs.filter((mob) => mob.health > 0);
}

export function paintMobs(world: World, secs: number): void {
  for (const mob of world.mobs)
    if (trooping(mob))
      world.field.paint(mob.side, mob.x, mob.z, SOUP.mob.size, SOUP.mob.rate * secs);
}

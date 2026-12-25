import { atan2, cos, gap, sin } from "#/math.ts";
import { AKA, MOB_BODY, POST_BODY, SIDES, TICK, ticks, WAVES } from "#/rules/index.ts";
import { radiusOf } from "./body.ts";
import { hurtHero, hurtMob, hurtPost } from "./combat.ts";
import { alive, cue, freshId } from "./world.ts";
import type { Mob, World } from "./world.ts";

function called(world: World): void {
  if (world.tick < world.nextWave) return;
  world.wave += 1;
  world.nextWave = world.tick + ticks(WAVES.every);
  for (const side of SIDES) {
    const kinds = [
      ...Array.from({ length: WAVES.dumps }, () => "dump" as const),
      ...Array.from({ length: WAVES.pumps }, () => "pump" as const),
    ];
    kinds.forEach((mob, n) => {
      world.spawns.push({
        tick: world.tick + ticks(n * WAVES.gapBetween),
        side,
        mob,
        lane: (n % 2) * 2 - 1,
      });
    });
  }
  cue(world, { kind: "wave", ago: 0, number: world.wave });
}

function spawned(world: World): void {
  world.spawns = world.spawns.filter((spawn) => {
    if (spawn.tick > world.tick) return true;
    const body = MOB_BODY[spawn.mob];
    const health = body.hp * (1 + world.wave * 0.09);
    world.mobs.push({
      id: freshId(world),
      side: spawn.side,
      mob: spawn.mob,
      x: spawn.side === AKA ? -274 : 274,
      z: spawn.lane * 11,
      hp: 1,
      swings: 0,
      health,
      healthMax: health,
      lane: spawn.lane,
      wait: 0,
    });
    return false;
  });
}

interface Prey {
  x: number;
  z: number;
  radius: number;
  hit(harm: number): void;
}

function preyOf(world: World, mob: Mob): Prey | undefined {
  const { sight } = MOB_BODY[mob.mob];
  let best: Prey | undefined;
  let least: number = sight;
  for (const other of world.mobs) {
    if (other.side === mob.side || other.health <= 0) continue;
    const far = gap(other.x, other.z, mob.x, mob.z);
    if (far >= least) continue;
    least = far;
    best = {
      x: other.x,
      z: other.z,
      radius: MOB_BODY[other.mob].radius,
      hit: (harm) => {
        hurtMob(world, other, harm * 2.4, undefined);
      },
    };
  }
  if (best) return best;
  for (const post of world.posts) {
    if (post.side === mob.side || post.hp <= 0 || post.shut) continue;
    const { radius } = POST_BODY[post.post];
    const far = gap(post.x, post.z, mob.x, mob.z) - radius;
    if (far >= least) continue;
    least = far;
    best = {
      x: post.x,
      z: post.z,
      radius,
      hit: () => {
        hurtPost(world, post, MOB_BODY[mob.mob].post, undefined, mob.id, "none");
      },
    };
  }
  if (best) return best;
  for (const hero of world.heroes) {
    if (hero.side === mob.side || !alive(hero)) continue;
    const far = gap(hero.x, hero.z, mob.x, mob.z) - radiusOf(hero);
    if (far >= least) continue;
    least = far;
    best = {
      x: hero.x,
      z: hero.z,
      radius: radiusOf(hero),
      hit: (harm) => {
        hurtHero(
          world,
          hero,
          harm,
          undefined,
          atan2(hero.z - mob.z, hero.x - mob.x),
          false,
          "none",
          mob.id,
        );
      },
    };
  }
  return best;
}

function trampled(world: World, mob: Mob): boolean {
  const { radius } = MOB_BODY[mob.mob];
  for (const hero of world.heroes)
    if (
      hero.side !== mob.side &&
      alive(hero) &&
      hero.lift < 5 &&
      gap(hero.x, hero.z, mob.x, mob.z) < radiusOf(hero) * 0.8 + radius
    ) {
      hurtMob(world, mob, 9, hero);
      return mob.health <= 0;
    }
  return false;
}

function drive(world: World, mob: Mob): void {
  if (trampled(world, mob)) return;
  const body = MOB_BODY[mob.mob];
  if (mob.wait > 0) mob.wait -= 1;
  const prey = preyOf(world, mob);
  const goal = prey ?? { x: mob.side === AKA ? 300 : -300, z: mob.lane * 11, radius: 0 };
  const far = gap(goal.x, goal.z, mob.x, mob.z);
  if (prey && far - prey.radius <= body.reach) {
    if (mob.wait === 0) {
      mob.wait = ticks(body.every);
      mob.swings = (mob.swings + 1) % 256;
      prey.hit(body.harm);
    }
    return;
  }
  const face = atan2(goal.z - mob.z, goal.x - mob.x);
  mob.x += cos(face) * body.pace * TICK;
  mob.z += sin(face) * body.pace * TICK;
}

function spread(world: World): void {
  const { mobs } = world;
  for (let a = 0; a < mobs.length; a++)
    for (let b = a + 1; b < mobs.length; b++) {
      const [one, two] = [mobs[a]!, mobs[b]!];
      const need = MOB_BODY[one.mob].radius + MOB_BODY[two.mob].radius + 1;
      const dx = two.x - one.x;
      const dz = two.z - one.z;
      const far = Math.sqrt(dx * dx + dz * dz);
      if (far >= need) continue;
      const [nx, nz] = far > 0.01 ? [dx / far, dz / far] : [0, 1];
      const push = (need - far) * 0.25;
      one.x -= nx * push;
      one.z -= nz * push;
      two.x += nx * push;
      two.z += nz * push;
    }
  for (const mob of mobs)
    for (const post of world.posts) {
      if (post.hp <= 0) continue;
      const need = POST_BODY[post.post].radius + MOB_BODY[mob.mob].radius;
      const far = gap(mob.x, mob.z, post.x, post.z);
      if (far >= need || far < 0.01) continue;
      mob.x = post.x + ((mob.x - post.x) / far) * need;
      mob.z = post.z + ((mob.z - post.z) / far) * need;
    }
}

export function stepMobs(world: World): void {
  called(world);
  spawned(world);
  for (const mob of world.mobs) if (mob.health > 0) drive(world, mob);
  spread(world);
  world.mobs = world.mobs.filter((mob) => mob.health > 0);
}

export function nearestMob(
  world: World,
  side: Mob["side"],
  x: number,
  z: number,
  far: number,
): Mob | undefined {
  let best: Mob | undefined;
  let least = far;
  for (const mob of world.mobs) {
    if (mob.side !== side || mob.health <= 0) continue;
    const out = gap(mob.x, mob.z, x, z);
    if (out < least) {
      least = out;
      best = mob;
    }
  }
  return best;
}

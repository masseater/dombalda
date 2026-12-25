import { gap } from "#/math.ts";
import { HERO_BODY, NOBODY, POST_BODY, SOUP, TICK, ticks, WILD } from "#/rules/index.ts";
import { freshId, reachable } from "./world.ts";
import type { Post, World } from "./world.ts";

function preyOf(world: World, post: Post): number {
  const reach = POST_BODY[post.post].reach;
  const near = (x: number, z: number, radius: number) =>
    gap(x, z, post.x, post.z) - radius <= reach;
  const guarded = world.heroes.some(
    (hero) =>
      hero.side === post.side && hero.calm < 20 && reachable(hero) && near(hero.x, hero.z, 4),
  );
  const bold = world.heroes.find(
    (hero) =>
      hero.side !== post.side &&
      hero.provoked > 0 &&
      guarded &&
      reachable(hero) &&
      near(hero.x, hero.z, HERO_BODY.radius),
  );
  if (bold) return bold.id;
  const kept = world.mobs.find((mob) => mob.id === post.prey && mob.health > 0);
  if (kept && near(kept.x, kept.z, 0.7)) return kept.id;
  let best = NOBODY;
  let closest = Infinity;
  for (const mob of world.mobs) {
    if (mob.side === post.side || mob.side === WILD || !near(mob.x, mob.z, 0.7)) continue;
    const far = gap(mob.x, mob.z, post.x, post.z);
    if (far < closest) {
      closest = far;
      best = mob.id;
    }
  }
  if (best !== NOBODY) return best;
  for (const hero of world.heroes) {
    if (hero.side === post.side || !reachable(hero) || !near(hero.x, hero.z, HERO_BODY.radius))
      continue;
    const far = gap(hero.x, hero.z, post.x, post.z);
    if (far < closest) {
      closest = far;
      best = hero.id;
    }
  }
  return best;
}

export function stepPosts(world: World): void {
  for (const post of world.posts) {
    if (post.hp <= 0) {
      post.prey = NOBODY;
      continue;
    }
    post.calm += 1;
    if (post.wait > 0) post.wait -= 1;
    if (post.post === "naruto") {
      if (post.calm > ticks(6))
        post.hp = Math.min(post.hpMax, post.hp + post.hpMax * POST_BODY.mend * TICK);
      continue;
    }
    const prey = preyOf(world, post);
    if (prey !== post.prey) {
      post.heat = 0;
      post.wait = Math.max(post.wait, ticks(0.45));
    }
    post.prey = prey;
    if (prey === NOBODY || post.wait > 0) continue;
    const body = POST_BODY[post.post];
    post.wait = ticks(body.every);
    const hero = prey < 16;
    const power = hero ? 1 + body.grow * Math.min(post.heat, body.growMost) : 1.25;
    if (hero) post.heat += 1;
    world.shots.push({
      id: freshId(world),
      side: post.side,
      shot: "boil",
      by: post.id,
      act: "none",
      x: post.x,
      z: post.z,
      atX: post.x,
      atZ: post.z,
      face: 0,
      speed: POST_BODY.speed,
      homing: true,
      born: world.tick,
      left: 99,
      radius: 0.5,
      blow: { harm: body.harm, heavy: true },
      power,
      to: prey,
      pierce: false,
      paint: 0,
      struck: new Set(),
    });
  }
}

export function paintPosts(world: World, secs: number): void {
  for (const post of world.posts) {
    if (post.hp <= 0) continue;
    const spring = SOUP[post.post];
    world.field.paint(post.side, post.x, post.z, spring.size, spring.rate * secs);
  }
}

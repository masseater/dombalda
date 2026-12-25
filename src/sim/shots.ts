import { atan2, cos, gap, sin } from "#/math.ts";
import { HERO_BODY, inside, MOB_BODY, POST_BODY, SOUP, TICK } from "#/rules/index.ts";
import { afflict, hurtHero, hurtMob, hurtPost } from "./combat.ts";
import { cue, reachable } from "./world.ts";
import type { Hero, Shot, World } from "./world.ts";

function crosses(
  shot: Shot,
  toX: number,
  toZ: number,
  x: number,
  z: number,
  radius: number,
): boolean {
  const dx = toX - shot.atX;
  const dz = toZ - shot.atZ;
  const size = dx * dx + dz * dz;
  const along =
    size > 0 ? Math.max(0, Math.min(1, ((x - shot.atX) * dx + (z - shot.atZ) * dz) / size)) : 0;
  return gap(shot.atX + dx * along, shot.atZ + dz * along, x, z) <= radius + shot.radius;
}

function chase(world: World, shot: Shot): boolean {
  const hero = shot.to < 16 ? world.heroes[shot.to] : undefined;
  const mob = hero ? undefined : world.mobs.find((each) => each.id === shot.to);
  const post = hero || mob ? undefined : world.posts.find((each) => each.id === shot.to);
  const goal = hero ?? mob ?? post;
  if (!goal || (hero && !reachable(hero)) || (mob && mob.health <= 0)) return false;
  const far = gap(shot.atX, shot.atZ, goal.x, goal.z);
  const step = shot.speed * TICK;
  shot.face = atan2(goal.z - shot.atZ, goal.x - shot.atX);
  if (far > step + 0.4) {
    shot.atX += (step * (goal.x - shot.atX)) / far;
    shot.atZ += (step * (goal.z - shot.atZ)) / far;
    shot.x = shot.atX;
    shot.z = shot.atZ;
    return true;
  }
  const by = shot.by < 16 ? world.heroes[shot.by] : undefined;
  const harm = shot.blow.harm * shot.power;
  if (hero) hurtHero(world, hero, harm, by, shot.by, shot.blow.heavy ?? false, shot.act);
  else if (mob) hurtMob(world, mob, harm, by);
  else if (post) hurtPost(world, post, harm, by, shot.by, shot.act);
  return false;
}

function strikeAlong(world: World, shot: Shot, by: Hero, toX: number, toZ: number): boolean {
  const harm = shot.blow.harm * shot.power;
  for (const foe of world.heroes) {
    if (foe.side === shot.side || !reachable(foe) || shot.struck.has(foe.id)) continue;
    if (!crosses(shot, toX, toZ, foe.x, foe.z, HERO_BODY.radius)) continue;
    hurtHero(world, foe, harm, by, shot.by, shot.blow.heavy ?? false, shot.act);
    afflict(foe, shot.blow, by, shot.face, shot.act);
    shot.struck.add(foe.id);
    if (!shot.pierce) return true;
  }
  for (const mob of world.mobs) {
    if (mob.side === shot.side || mob.health <= 0 || shot.struck.has(mob.id)) continue;
    if (!crosses(shot, toX, toZ, mob.x, mob.z, MOB_BODY[mob.mob].radius)) continue;
    hurtMob(world, mob, harm, by);
    shot.struck.add(mob.id);
    if (!shot.pierce) return true;
  }
  for (const post of world.posts) {
    if (post.side === shot.side || post.hp <= 0 || shot.struck.has(post.id)) continue;
    if (!crosses(shot, toX, toZ, post.x, post.z, POST_BODY[post.post].radius)) continue;
    hurtPost(world, post, harm * POST_BODY.hero, by, shot.by, shot.act);
    shot.struck.add(post.id);
    return true;
  }
  return false;
}

function fly(world: World, shot: Shot): boolean {
  if (shot.homing) return chase(world, shot);
  const step = Math.min(shot.left, shot.speed * TICK);
  const toX = shot.atX + cos(shot.face) * step;
  const toZ = shot.atZ + sin(shot.face) * step;
  const by = world.heroes[shot.by]!;
  if (strikeAlong(world, shot, by, toX, toZ)) return false;
  for (const zone of world.zones)
    if (zone.spec.blocks && zone.side !== shot.side)
      if (inside({ form: "disc", size: zone.spec.blocks, wide: 0 }, zone, toX, toZ, 0))
        return false;
  for (const rock of world.arena.rocks)
    if (gap(toX, toZ, rock.x, rock.z) < rock.r + shot.radius * 0.5) return false;
  if (shot.paint > 0) by.painted += world.field.paint(shot.side, toX, toZ, shot.paint, 0.85);
  shot.atX = toX;
  shot.atZ = toZ;
  shot.left -= step;
  if (shot.left > 0.001) return true;
  if (shot.paint > 0)
    cue(world, { kind: "splash", ago: 0, side: shot.side, x: toX, z: toZ, size: SOUP.mobFall });
  return false;
}

export function stepShots(world: World): void {
  world.shots = world.shots.filter((shot) => fly(world, shot));
}

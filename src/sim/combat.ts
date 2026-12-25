import { actionOf } from "#/heroes/index.ts";
import { atan2, gap } from "#/math.ts";
import {
  AKA,
  BODY,
  hourAt,
  GROWTH,
  MARK,
  MASS,
  NOBODY,
  POST_BODY,
  respawnOf,
  rival,
  sizeOf,
  ticks,
} from "#/rules/index.ts";
import type { Act, Blow, Fling } from "#/rules/index.ts";
import { dashed, interrupt, slipping } from "./body.ts";
import { absorbed, shrunk } from "./growth.ts";
import { shed, strewn } from "./scraps.ts";
import { alive, cue } from "./world.ts";
import type { Hero, Mob, Post, World } from "./world.ts";

const HEAP = 26;

export function letGo(world: World, hero: Hero): void {
  if (hero.grip !== NOBODY) {
    const held = world.heroes[hero.grip];
    if (held) held.gripBy = NOBODY;
  }
  hero.grip = NOBODY;
  hero.gripLeft = 0;
  hero.gripBlow = null;
}

function freed(world: World, hero: Hero): void {
  const by = world.heroes[hero.gripBy];
  if (by) letGo(world, by);
  hero.gripBy = NOBODY;
}

function felled(world: World, hero: Hero, by: Hero | undefined, act: Act, face: number): void {
  interrupt(hero);
  letGo(world, hero);
  freed(world, hero);
  strewn(world, hero, hero.cap * MASS.burst, 7, 20);
  hero.mass = 0;
  hero.outLeft = ticks(respawnOf(world.flow.clock));
  hero.deaths += 1;
  hero.held = 0;
  hero.downLeft = 0;
  hero.rush = 0;
  hero.arc = 0;
  hero.lift = 0;
  hero.dash = null;
  hero.land = null;
  hero.shed = 0;
  if (hero.side === AKA) world.flow.killsAo += 1;
  else world.flow.killsAka += 1;
  if (by) {
    by.kills += 1;
    absorbed(hero, by, GROWTH.slain);
  }
  let aid = 0;
  for (const [id, tick] of hero.wrongs) {
    const helper = world.heroes[id];
    if (!helper || helper === by || tick < world.tick - ticks(9)) continue;
    aid |= 1 << id;
    helper.assists += 1;
    absorbed(hero, helper, GROWTH.aided);
  }
  shrunk(hero);
  hero.wrongs = [];
  cue(world, {
    kind: "fall",
    ago: 0,
    to: hero.id,
    by: by?.id ?? 0xff,
    act,
    aid,
    x: hero.x,
    z: hero.z,
    face,
  });
}

export function slipped(world: World, hero: Hero, by: Hero, told: boolean): boolean {
  if (!slipping(hero)) return false;
  if (!told || hero.riposte > 0) return true;
  hero.riposte = ticks(BODY.riposte);
  hero.coolLeap = ticks(actionOf(hero.hero, "leap", 0).cool * 0.5);
  cue(world, {
    kind: "dodge",
    ago: 0,
    by: hero.id,
    from: by.id,
    act: by.act,
    x: hero.x,
    z: hero.z,
    face: atan2(hero.z - by.z, hero.x - by.x),
  });
  return true;
}

export function hurtHero(
  world: World,
  hero: Hero,
  harm: number,
  by: Hero | undefined,
  face: number,
  heavy: boolean,
  act: Act,
  from = by?.id ?? NOBODY,
): void {
  if (!alive(hero) || hero.safe > 0 || harm <= 0 || slipping(hero)) return;
  const dealt = Math.max(1, Math.round(harm * (1 - (hero.steelLeft > 0 ? hero.steel : 0))));
  const lost = Math.min(hero.mass, dealt);
  hero.mass -= lost;
  hero.calm = 0;
  hero.taken += lost;
  hero.shed += lost * MASS.scraps;
  if (by) {
    by.dealt += lost;
    by.calm = 0;
    hero.wrongs = [...hero.wrongs.filter(([id]) => id !== by.id), [by.id, world.tick]];
  }
  cue(world, {
    kind: "hit",
    ago: 0,
    by: from,
    to: hero.id,
    act,
    harm: dealt,
    heavy,
    x: hero.x,
    z: hero.z,
    face,
  });
  while (hero.shed >= HEAP) {
    hero.shed -= HEAP;
    shed(world, hero, HEAP, face, heavy ? 26 : 17);
  }
  if (hero.mass > 0) return;
  let killer = by;
  if (!killer) {
    let last = world.tick - ticks(9);
    for (const [id, tick] of hero.wrongs)
      if (tick >= last) {
        last = tick;
        killer = world.heroes[id];
      }
  }
  felled(world, hero, killer, act, face);
}

export function flingFrom(world: World, hero: Hero, fling: Fling, face: number): void {
  if (!alive(hero) || hero.safe > 0 || hero.steady > 0 || hero.gripBy !== NOBODY) return;
  if (slipping(hero)) return;
  if (hero.steelLeft > 0 && hero.steel >= 0.4) return;
  interrupt(hero);
  letGo(world, hero);
  hero.dash = null;
  hero.land = null;
  dashed(hero, face, fling.far, fling.secs, fling.high);
  hero.held = Math.max(hero.held, ticks(fling.secs) + 1);
  hero.downLeft = ticks(BODY.downed);
  hero.struck = [];
}

export function afflict(
  world: World,
  hero: Hero,
  blow: Blow,
  by: Hero | undefined,
  face: number,
): void {
  if (!alive(hero) || hero.safe > 0 || slipping(hero)) return;
  const firm = hero.steelLeft > 0 && hero.steel >= 0.4;
  if (blow.slow) {
    hero.slow = Math.max(hero.slowLeft > 0 ? hero.slow : 0, blow.slow.share);
    hero.slowLeft = Math.max(hero.slowLeft, ticks(blow.slow.secs));
  }
  if (blow.stun && !firm && hero.steady === 0) {
    hero.held = Math.max(hero.held, ticks(blow.stun));
    if (hero.act !== "ult") interrupt(hero);
    letGo(world, hero);
  }
  if (blow.pull && by && !firm && hero.rush === 0) {
    const far = gap(hero.x, hero.z, by.x, by.z);
    const share = Math.min(1, blow.pull / Math.max(1, far));
    hero.x += (by.x - hero.x) * share;
    hero.z += (by.z - hero.z) * share;
  }
  if (blow.fling) {
    const lever = by ? sizeOf(by.mass) / Math.sqrt(sizeOf(hero.mass)) : 1;
    flingFrom(world, hero, { ...blow.fling, far: blow.fling.far * lever }, face);
  }
}

export function hurtMob(world: World, mob: Mob, harm: number, by: Hero | undefined): void {
  if (mob.health <= 0) return;
  mob.health -= harm;
  mob.hp = Math.max(0, mob.health / mob.healthMax);
  if (mob.health > 0) return;
  if (by) by.mass = Math.min(by.cap, by.mass + 6);
  cue(world, { kind: "pop", ago: 0, to: mob.id, x: mob.x, z: mob.z, side: mob.side });
}

export function hurtPost(
  world: World,
  post: Post,
  harm: number,
  by: Hero | undefined,
  from: number,
  act: Act,
): void {
  if (post.hp <= 0 || post.shut || world.flow.winner !== "none") return;
  const dealt = Math.max(1, Math.round(harm * (by ? POST_BODY.hero[hourAt(world.flow.clock)] : 1)));
  post.hp = Math.max(0, post.hp - dealt);
  const face = by ? atan2(post.z - by.z, post.x - by.x) : post.x > 0 ? 0 : Math.PI;
  if (by) {
    by.toPosts += dealt;
    cue(world, {
      kind: "hit",
      ago: 0,
      by: from,
      to: post.id,
      act,
      harm: dealt,
      heavy: false,
      x: post.x,
      z: post.z,
      face,
    });
  }
  if (post.hp > 0) return;
  cue(world, { kind: "break", ago: 0, to: post.id, by: from, face });
  if (post.post === "tower") world.flow.winner = rival(post.side) === AKA ? "aka" : "ao";
  else if (
    !world.posts.some((other) => other.side === post.side && other.post === "pylon" && other.hp > 0)
  )
    for (const other of world.posts) if (other.side === post.side) other.shut = false;
}

export function marksOf(hero: Hero): number {
  const flung = hero.held > 0 && hero.rush > 0 && hero.arc > 0;
  return (
    (hero.slowLeft > 0 ? MARK.slow : 0) |
    (hero.held > 0 && !flung && hero.downLeft === 0 ? MARK.stun : 0) |
    (flung ? MARK.flung : 0) |
    (hero.held > 0 && !flung && hero.downLeft > 0 ? MARK.down : 0) |
    (hero.gripBy !== NOBODY ? MARK.held : 0) |
    (hero.grip !== NOBODY ? MARK.holding : 0) |
    (hero.steelLeft > 0 ? MARK.steel : 0) |
    (hero.lift > 0 && !flung ? MARK.leap : 0) |
    (hero.steady > 0 ? MARK.steady : 0) |
    (hero.safe > 0 ? MARK.safe : 0)
  );
}

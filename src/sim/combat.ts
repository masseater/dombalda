import { kitOf } from "#/heroes/index.ts";
import { atan2, clamp, cos, gap, sin } from "#/math.ts";
import {
  AKA,
  doneOf,
  DONENESS,
  LEVELS,
  MARK,
  MOB_BODY,
  NOBODY,
  POST_BODY,
  powerOf,
  PRICE,
  priceOf,
  respawnOf,
  rival,
  SOUP,
  ticks,
  WILD,
  xpTo,
} from "#/rules/index.ts";
import type { Act, Blow, Camp, Side } from "#/rules/index.ts";
import { interrupt } from "./body.ts";
import { alive, cue, freshId, reachable } from "./world.ts";
import type { Hero, Mob, Post, World } from "./world.ts";

export function has(hero: Hero, spice: Hero["spice1"]): boolean {
  return hero.spice1 === spice || hero.spice2 === spice || hero.spice3 === spice;
}

export function mightOf(hero: Hero): number {
  return powerOf(hero.level) * DONENESS.might[doneOf(hero.done)];
}

function rise(hero: Hero, amount: number): void {
  hero.price += Math.round(amount * (kitOf(hero.hero).worth ?? 1));
}

function earn(world: World, hero: Hero, amount: number): void {
  if (hero.level >= LEVELS.most) return;
  const lead = Math.max(...world.heroes.map((each) => each.level)) - hero.level;
  let points = hero.xp * xpTo(hero.level) + amount * (1 + LEVELS.chase * lead);
  while (hero.level < LEVELS.most && points >= xpTo(hero.level)) {
    points -= xpTo(hero.level);
    hero.level += 1;
    const more = kitOf(hero.hero).body.hpUp;
    hero.hpMax += more;
    if (alive(hero)) hero.hp += more;
    rise(hero, PRICE.level);
    cue(world, { kind: "level", ago: 0, to: hero.id, level: hero.level });
  }
  hero.xp = hero.level >= LEVELS.most ? 1 : points / xpTo(hero.level);
}

export function reward(world: World, side: Side, x: number, z: number, amount: number): void {
  const near = world.heroes.filter(
    (hero) => hero.side === side && alive(hero) && gap(hero.x, hero.z, x, z) <= LEVELS.near,
  );
  const each = near.length > 1 ? amount * LEVELS.shared : amount;
  for (const hero of near) earn(world, hero, each);
}

function splash(world: World, side: Side, x: number, z: number, size: number): number {
  cue(world, { kind: "splash", ago: 0, side, x, z, size });
  return world.field.paint(side, x, z, size, 1);
}

export function cheapen(hero: Hero): void {
  const base = priceOf(kitOf(hero.hero));
  hero.price = Math.round(base + (hero.price - base) * (1 - PRICE.fall));
}

export function felled(world: World, hero: Hero, by: Hero | undefined, act: Act): void {
  const price = hero.price;
  interrupt(hero);
  hero.hp = 0;
  hero.guard = 0;
  hero.outLeft = ticks(respawnOf(hero.level, world.flow.phase === "shime"));
  hero.deaths += 1;
  hero.streak = 0;
  hero.burnLeft = 0;
  hero.held = 0;
  hero.rush = 0;
  hero.hopSpan = 0;
  hero.lift = 0;
  if (rival(hero.side) === 0) world.flow.killsAka += 1;
  else world.flow.killsShiro += 1;
  const since = world.tick - ticks(9);
  if (by) {
    by.kills += 1;
    by.streak += 1;
    rise(by, PRICE.kill);
    earn(world, by, LEVELS.hero + Math.max(0, price - by.price * 0.5) * LEVELS.heroPrice * 2);
  }
  let aid = 0;
  for (const [id, tick] of hero.wrongs) {
    const helper = world.heroes[id];
    if (!helper || helper === by || tick < since) continue;
    aid |= 1 << id;
    helper.assists += 1;
    rise(helper, PRICE.assist);
    earn(world, helper, LEVELS.hero * 0.6);
  }
  hero.wrongs.clear();
  cheapen(hero);
  const won = splash(world, rival(hero.side), hero.x, hero.z, SOUP.fall);
  if (by) by.painted += won;
  cue(world, {
    kind: "fall",
    ago: 0,
    to: hero.id,
    by: by?.id ?? 0xff,
    act,
    aid,
    price,
    streak: by?.streak ?? 0,
    x: hero.x,
    z: hero.z,
  });
}

export function hurtHero(
  world: World,
  hero: Hero,
  harm: number,
  by: Hero | undefined,
  from: number,
  heavy: boolean,
  act: Act,
): void {
  if (!alive(hero) || hero.dive > 0 || harm <= 0) return;
  const cover = hero.wardLeft > 0 ? world.heroes[hero.wardBy] : undefined;
  const moved = cover && reachable(cover) ? hero.ward : 0;
  if (cover && moved > 0) wound(world, cover, harm * moved, by, from, false, act);
  wound(world, hero, harm * (1 - moved), by, from, heavy, act);
}

function wound(
  world: World,
  hero: Hero,
  harm: number,
  by: Hero | undefined,
  from: number,
  heavy: boolean,
  act: Act,
): void {
  const done = doneOf(hero.done);
  let dealt = harm * (kitOf(hero.hero).crust?.[done] ?? 1);
  if (done === "over" && !has(hero, "oroshi")) dealt *= DONENESS.frail;
  if (hero.steelLeft > 0) dealt *= 1 - hero.steel;
  if (by && has(by, "momiji") && hero.price > by.price) dealt *= 1.14;
  dealt = Math.max(1, Math.round(dealt));
  const kept = Math.min(hero.guard, dealt);
  hero.guard -= kept;
  hero.hp -= dealt - kept;
  hero.calm = 0;
  hero.taken += dealt;
  if (by) {
    by.dealt += dealt;
    by.provoked = ticks(1.6);
    hero.wrongs.set(by.id, world.tick);
    if (has(by, "goma") && alive(by)) by.hp = Math.min(by.hpMax, by.hp + dealt * 0.14);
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
    face: by ? atan2(hero.z - by.z, hero.x - by.x) : 0,
  });
  if (hero.hp <= 0) {
    let killer = by;
    if (!killer) {
      let last = world.tick - ticks(9);
      for (const [id, tick] of hero.wrongs)
        if (tick >= last) {
          last = tick;
          killer = world.heroes[id];
        }
    }
    felled(world, hero, killer, act);
  }
}

export function hurtMob(world: World, mob: Mob, harm: number, by: Hero | undefined): void {
  if (mob.health <= 0) return;
  mob.health -= harm;
  mob.calm = 0;
  if (by) mob.last = by.side;
  mob.hp = Math.max(0, mob.health / mob.healthMax);
  if (mob.health > 0 || mob.side === WILD) return;
  const side = by?.side ?? rival(mob.side);
  reward(world, rival(mob.side), mob.x, mob.z, mob.mob === "egg" ? LEVELS.egg : LEVELS.ball);
  world.field.paint(side, mob.x, mob.z, SOUP.mobFall, 0.8);
  cue(world, { kind: "pop", ago: 0, to: mob.id, x: mob.x, z: mob.z, side: mob.side });
}

function guardedHarm(world: World, post: Post, harm: number): number {
  if (post.post === "naruto") return harm;
  const escorted =
    (world.flow.ladle === "pour" && world.ladleTo === post.id) ||
    world.mobs.some(
      (mob) =>
        mob.side === rival(post.side) &&
        mob.health > 0 &&
        gap(mob.x, mob.z, post.x, post.z) < POST_BODY.escort,
    );
  const alone = escorted ? 1 : POST_BODY.alone;
  const tender = world.flow.clock < world.arena.times.tender ? POST_BODY.tender : 1;
  return harm * alone * tender * (world.flow.phase === "shime" ? POST_BODY.shime : 1);
}

function flip(world: World, post: Post): void {
  post.side = rival(post.side);
  post.hp = post.hpMax;
  splash(world, post.side, post.x, post.z, SOUP.bagFall);
  reward(world, post.side, post.x, post.z, LEVELS.naruto);
  cue(world, { kind: "flip", ago: 0, to: post.id, side: post.side });
}

export function hurtPost(
  world: World,
  post: Post,
  harm: number,
  by: Hero | undefined,
  from: number,
  act: Act,
): void {
  if (post.hp <= 0 || post.shut) return;
  const dealt = Math.max(1, Math.round(guardedHarm(world, post, harm)));
  post.hp = Math.max(0, post.hp - dealt);
  post.calm = 0;
  if (by) by.toPosts += dealt;
  if (by)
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
      face: atan2(post.z - by.z, post.x - by.x),
    });
  if (post.hp > 0) return;
  if (post.post === "naruto") {
    flip(world, post);
    return;
  }
  const side = rival(post.side);
  splash(world, side, post.x, post.z, SOUP.bagFall);
  cue(world, { kind: "break", ago: 0, to: post.id, by: from });
  if (post.post === "bag") {
    for (const hero of world.heroes)
      if (hero.side === side) {
        earn(world, hero, LEVELS.bag);
        if (hero === by || gap(hero.x, hero.z, post.x, post.z) < LEVELS.near) rise(hero, PRICE.bag);
      }
    for (const other of world.posts)
      if (other.side === post.side && other.post === "core") other.shut = false;
  } else {
    world.flow.winner = side === 0 ? "aka" : "shiro";
  }
}

export function afflict(
  hero: Hero,
  blow: Blow,
  by: Hero | undefined,
  face: number,
  act: Act,
): void {
  if (!alive(hero) || hero.dive > 0) return;
  if (by)
    by.snared +=
      (blow.stun ?? 0) +
      (blow.root ?? 0) +
      (blow.slow ? blow.slow.share * blow.slow.secs * 0.5 : 0);
  if (blow.slow && blow.slow.share >= (hero.slowLeft > 0 ? hero.slow : 0)) {
    hero.slow = blow.slow.share;
    hero.slowLeft = ticks(blow.slow.secs);
  }
  if (blow.stun) {
    hero.held = Math.max(hero.held, ticks(blow.stun));
    if (hero.act !== "ult" || !hero.fired) interrupt(hero);
  }
  if (blow.cook) {
    const before = hero.done;
    hero.done = clamp(hero.done + blow.cook, 0, DONENESS.most);
    if (by) by.stewed += Math.abs(hero.done - before);
  }
  if (blow.tag && by) {
    const moved = Math.round(by.price * blow.tag);
    by.price = Math.max(priceOf(kitOf(by.hero)), by.price - moved);
    hero.price += moved;
  }
  if (blow.root) hero.rooted = Math.max(hero.rooted, ticks(blow.root));
  if (blow.burn) {
    hero.burn = blow.burn.harm / ticks(blow.burn.secs);
    hero.burnLeft = ticks(blow.burn.secs);
    hero.burnBy = by?.id ?? NOBODY;
    hero.burnAct = act;
  }
  if (blow.push && hero.steelLeft === 0) {
    const secs = blow.push.secs;
    hero.rush = Math.max(1, ticks(secs));
    hero.hopSpan = 0;
    hero.lift = 0;
    hero.rushX = (cos(face) * blow.push.far) / secs;
    hero.rushZ = (sin(face) * blow.push.far) / secs;
  }
}

export function marksOf(hero: Hero): number {
  return (
    (hero.slowLeft > 0 ? MARK.slow : 0) |
    (hero.held > 0 ? MARK.stun : 0) |
    (hero.rooted > 0 ? MARK.root : 0) |
    (hero.burnLeft > 0 ? MARK.burn : 0) |
    (hero.hasteLeft > 0 ? MARK.haste : 0) |
    (hero.dive > 0 ? MARK.dive : 0) |
    (hero.lift > 0.05 ? MARK.air : 0) |
    (hero.steelLeft > 0 ? MARK.steel : 0) |
    (hero.grabbed ? MARK.held : 0) |
    (hero.wardLeft > 0 ? MARK.ward : 0)
  );
}

export function spawnMob(
  world: World,
  side: Camp,
  lane: number,
  mob: Mob["mob"],
  at: { x: number; z: number },
): Mob {
  const body = MOB_BODY[mob];
  const health = body.hp + body.hpUp * world.wave;
  const made: Mob = {
    id: freshId(world),
    side,
    mob,
    x: at.x,
    z: at.z,
    hp: 1,
    swings: 0,
    health,
    healthMax: health,
    lane,
    leg: 1,
    prey: NOBODY,
    wait: 0,
    windup: 0,
    calm: 0,
    last: AKA,
    power: 1 + world.wave * 0.03,
  };
  world.mobs.push(made);
  return made;
}

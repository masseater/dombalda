import { gap } from "#/math.ts";
import { doneOf, HERO_BODY, inside, POST_BODY, powerOf, ticks } from "#/rules/index.ts";
import type { Area, Blow, Fighter, Move, Patch, Slot, Spot, Throw } from "#/rules/index.ts";
import type { Body, BodyVerbs } from "./body.ts";
import { afflict, has, hurtHero, hurtMob, hurtPost, mightOf } from "./combat.ts";
import { cue, freshId, reachable } from "./world.ts";
import type { Hero, World } from "./world.ts";

function sting(by: Hero, blow: Blow): Blow {
  return has(by, "rayu") && blow.heavy && !blow.burn
    ? { ...blow, burn: { harm: 40, secs: 2 } }
    : blow;
}

export function strikeArea(
  world: World,
  by: Hero,
  area: Area,
  blow: Blow,
  at: Spot,
  power: number,
): number {
  let struck = 0;
  const felt = sting(by, blow);
  for (const foe of world.heroes) {
    if (foe.side === by.side || !reachable(foe)) continue;
    if (!inside(area, at, foe.x, foe.z, HERO_BODY.radius)) continue;
    struck += 1;
    const face = area.form === "disc" ? Math.atan2(foe.z - at.z, foe.x - at.x) : at.face;
    hurtHero(world, foe, felt.harm * power, by, by.id, felt.heavy ?? false);
    afflict(foe, felt, by, face);
  }
  for (const mob of world.mobs) {
    if (mob.side === by.side || mob.health <= 0) continue;
    if (!inside(area, at, mob.x, mob.z, 0.75)) continue;
    struck += 1;
    hurtMob(world, mob, felt.harm * power, by);
  }
  for (const post of world.posts) {
    if (post.side === by.side || post.hp <= 0 || post.shut) continue;
    if (!inside(area, at, post.x, post.z, POST_BODY[post.post].radius)) continue;
    struck += 1;
    hurtPost(world, post, felt.harm * power * POST_BODY.hero, by, by.id);
  }
  return struck;
}

export function shootFrom(world: World, by: Hero, spec: Throw): void {
  const face = by.face + (spec.turn ?? 0);
  world.shots.push({
    id: freshId(world),
    side: by.side,
    shot: spec.shot,
    by: by.id,
    x: by.x,
    z: by.z,
    atX: by.x,
    atZ: by.z,
    face,
    speed: spec.speed,
    homing: false,
    born: world.tick,
    left: spec.reach,
    radius: spec.radius,
    blow: sting(by, spec.blow),
    power: mightOf(by),
    to: -1,
    pierce: spec.pierce ?? false,
    paint: spec.paint ?? 0,
    struck: new Set(),
  });
}

function layFrom(world: World, by: Hero, spec: Patch): void {
  const at = spec.at ?? { x: by.x, z: by.z, face: by.face };
  world.zones.push({
    id: freshId(world),
    side: by.side,
    zone: spec.zone,
    form: spec.area.form,
    by: by.id,
    x: at.x,
    z: at.z,
    face: at.face,
    size: spec.area.size,
    wide: spec.area.wide,
    born: world.tick,
    arm: ticks(spec.arm),
    last: ticks(spec.last ?? spec.arm),
    spec,
    power: mightOf(by),
    prime: doneOf(by.done) === "prime",
  });
}

export function verbsOf(world: World): BodyVerbs {
  const own = (by: Fighter) => world.heroes[by.id]!;
  const announce = (kind: "act" | "release", body: Body, slot: Slot) => {
    cue(world, {
      kind,
      ago: 0,
      by: body.id,
      act: slot,
      step: body.step,
      prime: slot === "ult" || doneOf(body.done) === "prime",
      x: body.x,
      z: body.z,
      face: body.face,
    });
  };
  return {
    begun: (body: Body, slot: Slot) => {
      announce("act", body, slot);
    },
    fired: (body: Body, slot: Slot, move: Move) => {
      announce("release", body, slot);
      const hero = world.heroes[body.id]!;
      if (slot === "ult") {
        if (has(hero, "ponzu")) hero.done = 35;
      } else if (slot !== "attack" && has(hero, "yuzu")) {
        const cool = Math.round(ticks(move.cool) * 0.82);
        if (slot === "a") hero.coolA = cool;
        else if (slot === "b") hero.coolB = cool;
        else hero.coolDive = cool;
      }
    },
    strike: (by, area, blow, at) =>
      strikeArea(
        world,
        own(by),
        area,
        blow,
        at ?? { x: by.x, z: by.z, face: by.face },
        mightWhile(world, by),
      ),
    shoot: (by, spec) => {
      shootFrom(world, own(by), spec);
    },
    lay: (by, spec) => {
      layFrom(world, own(by), spec);
    },
    rush: (by, face, far, secs) => {
      const hero = own(by);
      hero.rush = Math.max(1, ticks(secs));
      hero.rushX = (Math.cos(face) * far) / secs;
      hero.rushZ = (Math.sin(face) * far) / secs;
      hero.hopSpan = 0;
    },
    hop: (by, x, z, secs) => {
      const hero = own(by);
      const span = Math.max(1, ticks(secs));
      const far = gap(x, z, hero.x, hero.z);
      const speed = far / (span / 30);
      const face = Math.atan2(z - hero.z, x - hero.x);
      hero.rush = span;
      hero.hopSpan = span;
      hero.rushX = Math.cos(face) * speed;
      hero.rushZ = Math.sin(face) * speed;
    },
    vanish: (by, secs) => {
      own(by).dive = ticks(secs);
    },
    steel: (by, share, secs) => {
      const hero = own(by);
      hero.steel = share;
      hero.steelLeft = ticks(secs);
    },
    haste: (by, share, secs) => {
      const hero = own(by);
      hero.haste = share;
      hero.hasteLeft = ticks(secs);
    },
    heal: (by, amount) => {
      const hero = own(by);
      const given = Math.min(hero.hpMax - hero.hp, amount * powerOf(hero.level));
      if (given < 1) return;
      hero.hp += given;
      cue(world, { kind: "heal", ago: 0, to: hero.id, amount: given });
    },
    guard: (by, amount, secs) => {
      const hero = own(by);
      hero.guard = Math.max(hero.guard, amount);
      hero.guardLeft = ticks(secs);
    },
    splash: (by, x, z, size) => {
      world.field.paint(by.side, x, z, size, 0.9);
      cue(world, { kind: "splash", ago: 0, side: by.side, x, z, size });
    },
  };
}

function mightWhile(world: World, by: Fighter): number {
  const hero = world.heroes[by.id]!;
  return hero.act === "ult" ? powerOf(hero.level) * 1.22 : mightOf(hero);
}

import { atan2, clamp, cos, gap, sin } from "#/math.ts";
import {
  doneOf,
  DONENESS,
  HERO_BODY,
  inside,
  MOB_BODY,
  POST_BODY,
  powerOf,
  ticks,
} from "#/rules/index.ts";
import type {
  Act,
  Area,
  Blow,
  Camp,
  Fighter,
  Help,
  Patch,
  Slot,
  Spot,
  Throw,
} from "#/rules/index.ts";
import { COOLS } from "./body.ts";
import type { Body, BodyVerbs } from "./body.ts";
import { afflict, has, hurtHero, hurtMob, hurtPost, mightOf } from "./combat.ts";
import { alive, cue, freshId, reachable } from "./world.ts";
import type { Hero, World } from "./world.ts";

function sting(by: Hero, blow: Blow): Blow {
  return has(by, "rayu") && blow.heavy && !blow.burn
    ? { ...blow, burn: { harm: 46, secs: 2 } }
    : blow;
}

function mend(world: World, by: Hero, to: Hero, amount: number): void {
  const given = Math.min(to.hpMax - to.hp, amount * powerOf(by.level));
  if (given < 1) return;
  to.hp += given;
  by.healed += given;
  cue(world, { kind: "heal", ago: 0, to: to.id, amount: given });
}

function shield(to: Hero, amount: number, secs: number): void {
  to.guard = Math.max(to.guard, Math.round(amount));
  to.guardLeft = Math.max(to.guardLeft, ticks(secs));
}

export function aidArea(world: World, by: Hero, area: Area, help: Help, at: Spot): number {
  let aided = 0;
  for (const friend of world.heroes) {
    if (friend.side !== by.side || !alive(friend)) continue;
    if (!inside(area, at, friend.x, friend.z, HERO_BODY.radius)) continue;
    aided += 1;
    if (help.heal) mend(world, by, friend, help.heal);
    if (help.guard) shield(friend, help.guard.amount * powerOf(by.level), help.guard.secs);
    if (help.haste) {
      friend.haste = help.haste.share;
      friend.hasteLeft = ticks(help.haste.secs);
    }
    if (friend === by) continue;
    if (help.ward) {
      friend.ward = help.ward.share;
      friend.wardLeft = ticks(help.ward.secs);
      friend.wardBy = by.id;
    }
    if (help.cook) {
      const before = friend.done;
      friend.done = clamp(before + help.cook, 0, Math.max(before, DONENESS.over - 1));
      by.stewed += friend.done - before;
    }
  }
  return aided;
}

export function strikeArea(
  world: World,
  by: Hero | undefined,
  side: Camp,
  area: Area,
  blow: Blow,
  at: Spot,
  power: number,
  act: Act = "none",
): number {
  let struck = 0;
  const felt = by ? sting(by, blow) : blow;
  const from = by?.id ?? 0xff;
  for (const foe of world.heroes) {
    if (foe.side === side || !reachable(foe)) continue;
    if (!inside(area, at, foe.x, foe.z, HERO_BODY.radius)) continue;
    struck += 1;
    const face = area.form === "disc" ? atan2(foe.z - at.z, foe.x - at.x) : at.face;
    hurtHero(world, foe, felt.harm * power, by, from, felt.heavy ?? false, act);
    afflict(foe, felt, by, face, act);
  }
  for (const mob of world.mobs) {
    if (mob.side === side || mob.health <= 0) continue;
    if (!inside(area, at, mob.x, mob.z, MOB_BODY[mob.mob].radius)) continue;
    struck += 1;
    hurtMob(world, mob, felt.harm * power, by);
  }
  for (const post of world.posts) {
    if (!by || post.side === side || post.hp <= 0 || post.shut) continue;
    if (!inside(area, at, post.x, post.z, POST_BODY[post.post].radius)) continue;
    struck += 1;
    hurtPost(world, post, felt.harm * power * POST_BODY.hero * (felt.siege ?? 1), by, from, act);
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
    act: by.act,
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
    act: by.act,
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
    fired: (body: Body, slot: Slot) => {
      announce("release", body, slot);
      const hero = world.heroes[body.id]!;
      if (slot === "ult") {
        if (has(hero, "ponzu")) hero.done = 25;
      } else if (slot !== "attack" && has(hero, "yuzu")) {
        hero[COOLS[slot]] = Math.round(hero[COOLS[slot]] * 0.82);
      }
    },
    strike: (by, area, blow, at) =>
      strikeArea(
        world,
        own(by),
        by.side,
        area,
        blow,
        at ?? { x: by.x, z: by.z, face: by.face },
        mightWhile(world, by),
        own(by).act,
      ),
    aid: (by, area, help, at) =>
      aidArea(world, own(by), area, help, at ?? { x: by.x, z: by.z, face: by.face }),
    shoot: (by, spec) => {
      shootFrom(world, own(by), spec);
    },
    lay: (by, spec) => {
      layFrom(world, own(by), spec);
    },
    rush: (by, face, far, secs) => {
      const hero = own(by);
      hero.rush = Math.max(1, ticks(secs));
      hero.rushX = (cos(face) * far) / secs;
      hero.rushZ = (sin(face) * far) / secs;
      hero.hopSpan = 0;
    },
    hop: (by, x, z, secs) => {
      const hero = own(by);
      const span = Math.max(1, ticks(secs));
      const far = gap(x, z, hero.x, hero.z);
      const speed = far / (span / 30);
      const face = atan2(z - hero.z, x - hero.x);
      hero.rush = span;
      hero.hopSpan = span;
      hero.rushX = cos(face) * speed;
      hero.rushZ = sin(face) * speed;
    },
    carry: (by, area, to) => {
      for (const foe of world.heroes) {
        if (foe.side === by.side || !reachable(foe) || foe.steelLeft > 0) continue;
        if (!inside(area, by, foe.x, foe.z, HERO_BODY.radius)) continue;
        foe.held = Math.max(foe.held, 3);
        foe.rush = 2;
        foe.hopSpan = 0;
        foe.rushX = (to.x - foe.x) * 8;
        foe.rushZ = (to.z - foe.z) * 8;
      }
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
      mend(world, own(by), own(by), amount);
    },
    guard: (by, amount, secs) => {
      shield(own(by), amount * powerOf(by.level), secs);
    },
    splash: (by, x, z, size) => {
      own(by).painted += world.field.paint(by.side, x, z, size, 0.9);
      cue(world, { kind: "splash", ago: 0, side: by.side, x, z, size });
    },
    refund: (by, slot, share) => {
      const hero = own(by);
      hero[COOLS[slot]] = Math.round(hero[COOLS[slot]] * (1 - share));
    },
  };
}

function mightWhile(world: World, by: Fighter): number {
  const hero = world.heroes[by.id]!;
  return hero.act === "ult" ? powerOf(hero.level) * 1.22 : mightOf(hero);
}

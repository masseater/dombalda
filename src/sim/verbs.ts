import { atan2, clamp, cos, gap, sin, wrapTurn } from "#/math.ts";
import {
  BODY,
  CRUSH,
  inside,
  lotsNear,
  mightOf,
  MOB_BODY,
  nearestIn,
  NOBODY,
  POST_BODY,
  rival,
  sizeOf,
  TICK,
  ticks,
} from "#/rules/index.ts";
import type { Area, Blow, Fighter, Lot, Spot } from "#/rules/index.ts";
import { kitOf } from "#/heroes/index.ts";
import { dashed, radiusOf } from "./body.ts";
import type { Body, BodyVerbs } from "./body.ts";
import { afflict, flingFrom, hurtHero, hurtMob, hurtPost } from "./combat.ts";
import { hurtLot, razed } from "./lots.ts";
import { strewn } from "./scraps.ts";
import { alive, cue, freshId } from "./world.ts";
import type { Hero, World } from "./world.ts";

export function smite(
  world: World,
  by: Hero,
  area: Area,
  at: Spot,
  blow: Blow,
  mass: number,
  once?: number[],
): number {
  const might = mightOf(mass);
  const harm = blow.harm * might;
  let hits = 0;
  for (const hero of world.heroes) {
    if (hero.side === by.side || !alive(hero) || once?.includes(hero.id)) continue;
    if (!inside(area, at, hero.x, hero.z, radiusOf(hero))) continue;
    once?.push(hero.id);
    hits += 1;
    const face =
      area.form === "lane"
        ? at.face
        : gap(hero.x, hero.z, at.x, at.z) > 1
          ? atan2(hero.z - at.z, hero.x - at.x)
          : at.face;
    hurtHero(world, hero, harm, by, face, blow.heavy ?? false, by.act);
    afflict(world, hero, blow, by, face);
  }
  for (const mob of world.mobs)
    if (mob.side === rival(by.side) && inside(area, at, mob.x, mob.z, MOB_BODY[mob.mob].radius))
      hurtMob(world, mob, harm, by);
  for (const post of world.posts)
    if (
      post.side !== by.side &&
      post.hp > 0 &&
      !once?.includes(post.id) &&
      inside(area, at, post.x, post.z, POST_BODY[post.post].radius)
    ) {
      once?.push(post.id);
      hits += 1;
      hurtPost(world, post, harm, by, by.id, by.act);
    }
  if (!once) razed(world, area, at, harm * (blow.raze ?? 1.5), by);
  return hits;
}

const self = (by: Fighter): Spot => ({ x: by.x, z: by.z, face: by.face });

function targetOf(
  world: World,
  body: Body,
  face: number,
  far: number,
  wide: number,
): { face: number; far: number } | undefined {
  const own = radiusOf(body);
  let best: { face: number; far: number } | undefined;
  let least = Infinity;
  const weigh = (x: number, z: number, radius: number, bias: number, id: number) => {
    const out = Math.max(0, gap(x, z, body.x, body.z) - radius - own);
    if (out > far) return;
    const turn = atan2(z - body.z, x - body.x);
    const off = Math.abs(wrapTurn(turn - face));
    if (off > wide && out > 4) return;
    const cost = out * 0.6 + off * 26 + bias;
    if (cost >= least) return;
    least = cost;
    best = { face: turn, far: out };
    body.prey = id;
  };
  body.prey = NOBODY;
  for (const hero of world.heroes)
    if (hero.side !== body.side && alive(hero)) weigh(hero.x, hero.z, radiusOf(hero), 0, hero.id);
  for (const post of world.posts)
    if (post.side !== body.side && post.hp > 0 && !post.shut)
      weigh(post.x, post.z, POST_BODY[post.post].radius, 14, post.id);
  for (const mob of world.mobs)
    if (mob.side !== body.side) weigh(mob.x, mob.z, MOB_BODY[mob.mob].radius, 22, mob.id);
  if (best) return best;
  for (const lot of lotsNear(body.x + cos(face) * 14, body.z + sin(face) * 14, 26)) {
    if (world.town[lot.id] === 0) continue;
    const near = nearestIn(lot, body.x, body.z);
    weigh(near.x, near.z, 0, 40, NOBODY);
  }
  return best;
}

export function verbsOf(world: World): BodyVerbs {
  const at = (by: Fighter) => world.heroes[by.id]!;
  const verbs: BodyVerbs = {
    strike: (by, area, blow, spot) => smite(world, at(by), area, spot ?? self(by), blow, by.mass),
    lay(by, spec) {
      const spot = spec.at ?? self(by);
      const every = spec.every ? ticks(spec.every.secs) : 0;
      world.zones.push({
        id: freshId(world),
        side: by.side,
        zone: spec.zone,
        form: spec.area.form,
        by: by.id,
        fromX: by.x,
        fromZ: by.z,
        x: spot.x,
        z: spot.z,
        face: spot.face,
        size: spec.area.size,
        wide: spec.area.wide,
        born: world.tick,
        arm: ticks(spec.arm),
        last: Math.max(ticks(spec.arm), ticks(spec.last ?? 0), every),
        act: at(by).act,
        spec,
        mass: by.mass,
      });
    },
    rush(by, spec) {
      const hero = at(by);
      hero.face = spec.face;
      hero.dash = spec;
      hero.struck = [];
      dashed(hero, spec.face, spec.far, spec.secs);
    },
    hop(by, spec) {
      const hero = at(by);
      hero.land = spec.land ?? null;
      const far = gap(spec.x, spec.z, hero.x, hero.z);
      const face = far > 0.5 ? atan2(spec.z - hero.z, spec.x - hero.x) : hero.face;
      hero.face = face;
      dashed(hero, face, far, spec.secs, spec.high);
    },
    hook(by, spec) {
      const hero = at(by);
      const area: Area = { form: "lane", size: spec.far, wide: spec.wide };
      let prey: Hero | undefined;
      let least = Infinity;
      for (const other of world.heroes) {
        if (other.side === hero.side || !alive(other)) continue;
        if (!inside(area, self(by), other.x, other.z, radiusOf(other))) continue;
        const far = gap(other.x, other.z, by.x, by.z);
        if (far < least) {
          least = far;
          prey = other;
        }
      }
      if (!prey) {
        razed(world, area, self(by), spec.blow.harm * mightOf(by.mass), hero);
        return;
      }
      const back = atan2(by.z - prey.z, by.x - prey.x);
      cue(world, { kind: "catch", ago: 0, by: hero.id, to: prey.id, x: prey.x, z: prey.z });
      hurtHero(world, prey, spec.blow.harm * mightOf(by.mass), hero, back, true, hero.act);
      if (!alive(prey) || (prey.steelLeft > 0 && prey.steel >= 0.4)) return;
      const far = Math.max(0, least - spec.to - radiusOf(hero) - radiusOf(prey));
      flingFrom(world, prey, { far, secs: spec.secs, high: 5 }, back);
      if (prey.rush > 0) prey.downLeft = ticks(0.3);
    },
    grab(by, spec) {
      const hero = at(by);
      let prey: Hero | undefined;
      let least = Infinity;
      for (const other of world.heroes) {
        if (other.side === hero.side || !alive(other) || other.safe > 0 || other.gripBy !== NOBODY)
          continue;
        if (!inside(spec.area, self(by), other.x, other.z, radiusOf(other))) continue;
        const far = gap(other.x, other.z, by.x, by.z);
        if (far < least) {
          least = far;
          prey = other;
        }
      }
      if (!prey) {
        razed(world, spec.area, self(by), spec.blow.harm, hero);
        hero.since += ticks(spec.hold);
        return;
      }
      if (prey.act !== "none") {
        prey.act = "none";
        prey.fired = false;
      }
      prey.rush = 0;
      prey.arc = 0;
      prey.dash = null;
      prey.land = null;
      prey.held = ticks(spec.hold) + 2;
      prey.downLeft = 0;
      prey.steady = 0;
      prey.gripBy = hero.id;
      hero.grip = prey.id;
      hero.gripLeft = ticks(spec.hold);
      hero.gripBlow = spec.blow;
      cue(world, { kind: "catch", ago: 0, by: hero.id, to: prey.id, x: prey.x, z: prey.z });
    },
    steel(by, share, secs) {
      const hero = at(by);
      hero.steel = share;
      hero.steelLeft = ticks(secs);
    },
    spill(by, share) {
      const hero = at(by);
      const lost = Math.min(hero.mass * 0.6, hero.cap * share);
      hero.mass -= lost;
      strewn(world, hero, lost * 0.6, 5, 30);
    },
    seek(body, face, move) {
      const reach = Math.max(BODY.contact, (move.lunge ?? 0) + move.reach * 0.5);
      const found = targetOf(world, body, face, Math.min(BODY.seek, reach + 12), BODY.wide);
      return found && { face: found.face, far: Math.max(0, found.far - 3) };
    },
    begun(body, slot, move) {
      move;
      cue(world, {
        kind: "act",
        ago: 0,
        by: body.id,
        act: slot,
        step: body.step,
        x: body.x,
        z: body.z,
        face: body.face,
      });
    },
    fired(body, slot, move) {
      if (slot === "ult") verbs.spill({ ...body }, 0.3);
      move;
      cue(world, {
        kind: "release",
        ago: 0,
        by: body.id,
        act: slot,
        step: body.step,
        x: body.x,
        z: body.z,
        face: body.face,
      });
    },
    during(body) {
      const hero = world.heroes[body.id]!;
      const { dash } = hero;
      if (!dash?.blow) return;
      const spot = { x: hero.x, z: hero.z, face: dash.face };
      const area: Area = { form: "disc", size: dash.wide ?? 8, wide: 0, ahead: 5 };
      smite(world, hero, area, spot, dash.blow, hero.mass, hero.struck);
    },
    landed(body) {
      const hero = world.heroes[body.id]!;
      const flung = hero.downLeft > 0 && hero.held > 0;
      hero.dash = null;
      if (hero.land) {
        const { area, blow } = hero.land;
        hero.land = null;
        smite(world, hero, area, { x: hero.x, z: hero.z, face: hero.face }, blow, hero.mass);
        cue(world, { kind: "land", ago: 0, to: hero.id, x: hero.x, z: hero.z, heavy: true });
      } else if (flung) {
        hero.held = hero.downLeft;
        cue(world, { kind: "land", ago: 0, to: hero.id, x: hero.x, z: hero.z, heavy: false });
      }
    },
    bump: (body, lot, x, z) => bump(world, world.heroes[body.id]!, lot, x, z),
  };
  return verbs;
}

function bump(world: World, hero: Hero, lot: Lot, x: number, z: number): boolean {
  const might = mightOf(hero.mass);
  const flung = hero.held > 0 && hero.rush > 0;
  const by = flung ? world.heroes[hero.wrongs.at(-1)?.[0] ?? -1] : hero;
  if (hero.rush > 0) {
    const face = atan2(hero.rushZ, hero.rushX);
    const speed = Math.sqrt(hero.rushX * hero.rushX + hero.rushZ * hero.rushZ);
    if (speed < 14) return false;
    const fell = hurtLot(
      world,
      lot,
      CRUSH.smash * might * clamp(speed / 90, 0.4, 1.4) * 0.5,
      by,
      face,
      { x, z },
    );
    if (flung && !hero.struck.includes(1000 + lot.id)) {
      hero.struck.push(1000 + lot.id);
      hurtHero(world, hero, fell ? CRUSH.crash : CRUSH.halt, by, face, true, "none");
      cue(world, { kind: "crash", ago: 0, to: hero.id, lot: lot.id, x, z, face, through: fell });
    }
    if (fell) {
      hero.rushX *= CRUSH.keep;
      hero.rushZ *= CRUSH.keep;
    }
    return fell;
  }
  const speed = Math.sqrt(hero.vx * hero.vx + hero.vz * hero.vz);
  if (speed < 3) return false;
  const face = atan2(z - hero.z, x - hero.x);
  const tall = kitOf(hero.hero).body.high * sizeOf(hero.mass);
  const low = lot.h < tall * CRUSH.low;
  const fell = hurtLot(world, lot, low ? 9999 : CRUSH.push * might * TICK, hero, face, { x, z });
  const drag = low ? CRUSH.dragLow : CRUSH.dragHigh;
  hero.vx *= drag;
  hero.vz *= drag;
  return fell;
}

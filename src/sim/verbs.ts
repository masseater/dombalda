import { atan2, gap } from "#/math.ts";
import {
  CRUSH,
  inside,
  MASS,
  mightOf,
  MOB_BODY,
  NOBODY,
  POST_BODY,
  rival,
  ticks,
  TRAIN_RULE,
} from "#/rules/index.ts";
import type { Area, Blow, Fighter, Lot, Spot } from "#/rules/index.ts";
import { dashed, radiusOf } from "./body.ts";
import type { BodyVerbs } from "./body.ts";
import { afflict, flingFrom, hurtHero, hurtMob, hurtPost, slipped } from "./combat.ts";
import { bitten, hurtLot, lotAt, razed } from "./lots.ts";
import { pushed } from "./push.ts";
import { strewn } from "./scraps.ts";
import { nearestFoe, sought } from "./seek.ts";
import { besideTrain, hurtTrain, running } from "./trains.ts";
import { alive, cue, freshId } from "./world.ts";
import type { Hero, World } from "./world.ts";

const WALLS = 1000;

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
    if (slipped(world, hero, by, blow.heavy === true || by.act === "attack")) continue;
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
  for (const train of world.trains) {
    const spot = besideTrain(train, at.x);
    if (!running(train) || once?.includes(train.id)) continue;
    if (!inside(area, at, spot.x, spot.z, TRAIN_RULE.wide)) continue;
    once?.push(train.id);
    hits += 1;
    hurtTrain(world, train, harm, by, by.act);
  }
  if (hits > 0) by.met = true;
  if (!once) razed(world, area, at, harm * (blow.raze ?? CRUSH.raze), by);
  return hits;
}

const self = (by: Fighter): Spot => ({ x: by.x, z: by.z, face: by.face });

export function verbsOf(world: World): BodyVerbs {
  const at = (by: Fighter) => world.heroes[by.id]!;
  const verbs: BodyVerbs = {
    strike: (by, area, blow, spot) => smite(world, at(by), area, spot ?? self(by), blow, by.mass),
    bite(by, { harm, mouth }) {
      const lot = lotAt(world, by.aimX, by.aimZ);
      if (lot) bitten(world, lot, harm * mightOf(by.mass), at(by), mouth);
    },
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
      const found = nearestFoe(world.heroes, { ...self(by), side: hero.side }, area, alive);
      if (!found) {
        razed(world, area, self(by), spec.blow.harm * mightOf(by.mass), hero);
        return;
      }
      const { foe: prey } = found;
      if (slipped(world, prey, hero, true)) return;
      hero.met = true;
      const back = atan2(by.z - prey.z, by.x - prey.x);
      cue(world, { kind: "catch", ago: 0, by: hero.id, to: prey.id, x: prey.x, z: prey.z });
      hurtHero(world, prey, spec.blow.harm * mightOf(by.mass), hero, back, true, hero.act);
      if (!alive(prey) || (prey.steelLeft > 0 && prey.steel >= 0.4)) return;
      const far = Math.max(0, found.far - spec.to - radiusOf(hero) - radiusOf(prey));
      flingFrom(world, prey, { far, secs: spec.secs, high: 5 }, back);
      if (prey.rush > 0) prey.downLeft = ticks(0.3);
    },
    grab(by, spec) {
      const hero = at(by);
      const free = (other: Hero) => alive(other) && other.safe === 0 && other.gripBy === NOBODY;
      const spot = { ...self(by), side: hero.side };
      const prey = nearestFoe(world.heroes, spot, spec.area, free)?.foe;
      if (!prey || slipped(world, prey, hero, true)) {
        razed(world, spec.area, self(by), spec.blow.harm, hero);
        hero.since += ticks(spec.hold);
        return;
      }
      hero.met = true;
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
    seek: (body, face, move) => sought(world, body, face, move),
    begun(body, slot) {
      Object.assign(world.heroes[body.id]!, { dash: null, land: null });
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
    fired(body, slot) {
      if (slot === "ult") verbs.spill({ ...body }, MASS.cost);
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
  const flung = hero.held > 0 && hero.rush > 0;
  const by = flung ? world.heroes[hero.wrongs.at(-1)?.[0] ?? -1] : hero;
  return pushed(hero, lot, x, z, (harm, face) => {
    const fell = hurtLot(world, lot, harm, by, face, { x, z });
    if (flung && !hero.struck.includes(WALLS + lot.id)) {
      hero.struck.push(WALLS + lot.id);
      hurtHero(world, hero, fell ? CRUSH.crash : CRUSH.halt, by, face, true, "none");
      cue(world, { kind: "crash", ago: 0, to: hero.id, lot: lot.id, x, z, face, through: fell });
    }
    return fell;
  });
}

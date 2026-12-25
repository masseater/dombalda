import { cos, sin } from "#/math.ts";
import { BODY, capAt, HOMES, MASS, NOBODY, sizeOf, TICK, ticks } from "#/rules/index.ts";
import type { Intent } from "#/rules/index.ts";
import { radiusOf, settleOut, stepBody } from "./body.ts";
import type { BodyVerbs } from "./body.ts";
import { afflict, hurtHero, letGo, marksOf } from "./combat.ts";
import { alive, cue } from "./world.ts";
import type { Hero, World } from "./world.ts";

const FADES = ["slowLeft", "steelLeft", "steady", "safe", "callLeft"] as const;

function reborn(world: World, hero: Hero): void {
  hero.outLeft -= 1;
  hero.out = hero.outLeft * TICK;
  if (hero.outLeft > 0) return;
  hero.x = hero.homeX;
  hero.z = hero.homeZ;
  hero.vx = 0;
  hero.vz = 0;
  hero.face = hero.homeX < 0 ? 0 : Math.PI;
  hero.mass = Math.round(hero.cap * MASS.reborn);
  hero.safe = ticks(1.5);
  hero.calm = ticks(BODY.calm);
  cue(world, { kind: "rise", ago: 0, to: hero.id });
}

function gripped(world: World, hero: Hero): void {
  const prey = world.heroes[hero.grip];
  if (!prey || !alive(prey)) {
    letGo(world, hero);
    return;
  }
  const out = radiusOf(hero) + radiusOf(prey) * 0.55;
  prey.x = hero.x + cos(hero.face) * out;
  prey.z = hero.z + sin(hero.face) * out;
  prey.held = Math.max(prey.held, 2);
  hero.gripLeft -= 1;
  prey.lift = Math.min(prey.lift + 3.2, 13 * sizeOf(hero.mass));
  if (hero.gripLeft > 0) return;
  const blow = hero.gripBlow!;
  letGo(world, hero);
  prey.gripBy = NOBODY;
  prey.lift = 0;
  hurtHero(world, prey, blow.harm, hero, hero.face, true, hero.act);
  afflict(world, prey, blow, hero, hero.face);
  hero.thrown += 1;
}

function parted(world: World): void {
  const { heroes } = world;
  for (let a = 0; a < heroes.length; a++)
    for (let b = a + 1; b < heroes.length; b++) {
      const [one, two] = [heroes[a]!, heroes[b]!];
      if (!alive(one) || !alive(two) || one.lift > 8 || two.lift > 8) continue;
      if (one.gripBy === two.id || two.gripBy === one.id) continue;
      const need = (radiusOf(one) + radiusOf(two)) * 0.86;
      const dx = two.x - one.x;
      const dz = two.z - one.z;
      const far = Math.sqrt(dx * dx + dz * dz);
      if (far >= need) continue;
      const [nx, nz] = far > 0.01 ? [dx / far, dz / far] : [1, 0];
      const share = two.mass / Math.max(1, one.mass + two.mass);
      const push = (need - far) * 0.5;
      one.x -= nx * push * share;
      one.z -= nz * push * share;
      two.x += nx * push * (1 - share);
      two.z += nz * push * (1 - share);
    }
}

function mended(hero: Hero): void {
  hero.calm += 1;
  const home = HOMES[hero.side]![0]!;
  const dx = hero.x - home.x;
  const dz = hero.z - home.z;
  if (hero.calm > ticks(2) && dx * dx + dz * dz < 40 * 40 && hero.mass < hero.cap * 0.8)
    hero.mass = Math.min(hero.cap * 0.8, hero.mass + hero.cap * 0.09 * TICK);
}

export function stepHeroes(world: World, intents: readonly Intent[], verbs: BodyVerbs): void {
  const cap = capAt(world.flow.clock);
  for (const hero of world.heroes) {
    hero.cap = cap;
    const intent = intents[hero.id];
    if (!intent) continue;
    hero.seq = intent.seq;
    if (intent.call !== "none" && hero.callLeft === 0) {
      hero.callLeft = ticks(2);
      cue(world, { kind: "call", ago: 0, by: hero.id, call: intent.call, x: hero.x, z: hero.z });
    }
    for (const name of FADES) if (hero[name] > 0) hero[name] -= 1;
    if (!alive(hero)) {
      reborn(world, hero);
      continue;
    }
    if (hero.held > 0) {
      hero.held -= 1;
      if (hero.held === 0 && hero.downLeft > 0) {
        hero.downLeft = 0;
        hero.steady = ticks(BODY.steady);
      }
    }
    hero.pace = hero.slowLeft > 0 ? 1 - hero.slow : 1;
    if (hero.gripBy === NOBODY) stepBody(hero, intent, world, verbs);
    mended(hero);
  }
  parted(world);
  for (const hero of world.heroes) {
    if (!alive(hero)) continue;
    if (hero.grip !== NOBODY) gripped(world, hero);
    if (hero.gripBy === NOBODY && hero.rush === 0) settleOut(world, hero, verbs);
    const brink = hero.mass >= hero.cap * MASS.ult;
    if (brink !== hero.brink) {
      hero.brink = brink;
      cue(world, { kind: "brink", ago: 0, to: hero.id, on: brink });
    }
    hero.marks = marksOf(hero);
  }
}

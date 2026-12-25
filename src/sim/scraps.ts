import { atan2, clamp, cos, gap, sin, TAU } from "#/math.ts";
import { BODY, EDGE, SCRAP_RULE, sizeOf, ticks } from "#/rules/index.ts";
import type { Lot, ScrapKind } from "#/rules/index.ts";
import { alive, cue, freshId } from "./world.ts";
import type { Hero, World } from "./world.ts";

export function scattered(
  world: World,
  scrap: ScrapKind,
  x: number,
  z: number,
  mass: number,
): void {
  if (mass < 1) return;
  world.scraps.push({
    id: freshId(world),
    scrap,
    x: clamp(x, 6 - EDGE.x, EDGE.x - 6),
    z: clamp(z, 6 - EDGE.z, EDGE.z - 6),
    mass: Math.round(mass),
    born: world.tick,
  });
  if (world.scraps.length > SCRAP_RULE.most) world.scraps.shift();
}

export function dropped(world: World, lot: Lot, by: Hero | undefined, face: number): void {
  const heaps = lot.mass > 150 ? 4 : lot.mass > 85 ? 3 : lot.mass > 45 ? 2 : 1;
  for (let n = 0; n < heaps; n++) {
    const wide = heaps === 1 ? 0 : 0.32;
    let x = lot.x + lot.w * wide * (world.dice.next() * 2 - 1);
    let z = lot.z + lot.d * wide * (world.dice.next() * 2 - 1);
    if (by) {
      const near = gap(x, z, by.x, by.z);
      const back = Math.max(0, near - 16) * 0.55;
      x -= cos(face) * back;
      z -= sin(face) * back;
    }
    scattered(world, "town", x, z, lot.mass / heaps);
  }
}

export function shed(world: World, hero: Hero, mass: number, face: number, far: number): void {
  const off = face + (world.dice.next() - 0.5) * 1.3;
  const out = far * (0.7 + world.dice.next() * 0.6);
  scattered(world, hero.hero, hero.x + cos(off) * out, hero.z + sin(off) * out, mass);
}

export function strewn(world: World, hero: Hero, mass: number, heaps: number, far: number): void {
  const turn = world.dice.next() * TAU;
  for (let n = 0; n < heaps; n++) shed(world, hero, mass / heaps, turn + (n * TAU) / heaps, far);
}

export function stepScraps(world: World): void {
  const ripe = ticks(SCRAP_RULE.ripe);
  const gone = ticks(SCRAP_RULE.lasts);
  world.scraps = world.scraps.filter((scrap) => {
    const age = world.tick - scrap.born;
    if (age < ripe) return true;
    let best: Hero | undefined;
    let least = Infinity;
    for (const hero of world.heroes) {
      if (!alive(hero) || hero.held > 0 || hero.mass >= hero.cap) continue;
      const far = gap(hero.x, hero.z, scrap.x, scrap.z) - BODY.radius * sizeOf(hero.mass);
      if (far < SCRAP_RULE.near && far < least) {
        least = far;
        best = hero;
      }
    }
    if (!best) return age < gone;
    const mass = Math.min(scrap.mass, best.cap - best.mass);
    best.mass += mass;
    best.eaten += mass;
    cue(world, { kind: "eat", ago: 0, by: best.id, mass, x: scrap.x, z: scrap.z });
    return false;
  });
}

export const away = (from: { x: number; z: number }, to: { x: number; z: number }): number =>
  atan2(to.z - from.z, to.x - from.x);

import { clamp } from "#/math.ts";
import { GROWTH } from "#/rules/index.ts";
import { cue, tierOf } from "./world.ts";
import type { Hero, World } from "./world.ts";

function widened(hero: Hero, by: number): void {
  hero.cap = clamp(hero.cap + by, GROWTH.least, GROWTH.most);
}

function behind(world: World, hero: Hero): number {
  const mean = world.heroes.reduce((sum, { cap }) => sum + cap, 0) / world.heroes.length;
  return clamp(mean / hero.cap, GROWTH.catchUp.low, GROWTH.catchUp.high);
}

export function fed(
  world: World,
  hero: Hero,
  mass: number,
  { lot, x, z }: { lot: number; x: number; z: number },
): void {
  widened(hero, mass * GROWTH.eaten * behind(world, hero));
  hero.mass = Math.min(hero.cap, hero.mass + mass);
  hero.eaten += mass;
  cue(world, { kind: "eat", ago: 0, by: hero.id, lot, mass, x, z });
}

export function absorbed(prey: Hero, by: Hero, share: number): void {
  const gain = prey.cap * share * clamp(prey.cap / by.cap, GROWTH.catchUp.low, GROWTH.catchUp.high);
  widened(by, gain);
  by.mass = Math.min(by.cap, by.mass + gain);
}

export function rewarded(world: World, hero: Hero, mass: number): void {
  widened(hero, mass * behind(world, hero));
}

export function shrunk(hero: Hero): void {
  widened(hero, -hero.cap * GROWTH.lost);
}

export function stepGrowth(world: World): void {
  for (const hero of world.heroes) {
    const tier = tierOf(hero.cap);
    if (tier > hero.tier)
      cue(world, {
        kind: "grow",
        ago: 0,
        by: hero.id,
        cap: Math.round(hero.cap),
        x: hero.x,
        z: hero.z,
      });
    hero.tier = tier;
  }
}

import { atan2, cos, gap, sin } from "#/math.ts";
import {
  CRUSH,
  GAS_RULE,
  LOTS,
  lotsNear,
  nearestIn,
  NOBODY,
  ticks,
  touches,
} from "#/rules/index.ts";
import type { Area, Lot, Spot } from "#/rules/index.ts";
import { flingFrom, hurtHero, hurtMob } from "./combat.ts";
import { fed } from "./growth.ts";
import { dropped, scattered } from "./scraps.ts";
import { alive, cue, laden } from "./world.ts";
import type { Hero, World } from "./world.ts";

function burst(world: World, lot: Lot, by: Hero | undefined): void {
  for (const hero of world.heroes) {
    const far = gap(hero.x, hero.z, lot.x, lot.z);
    if (!alive(hero) || far > GAS_RULE.size) continue;
    const face = atan2(hero.z - lot.z, hero.x - lot.x);
    hurtHero(
      world,
      hero,
      GAS_RULE.harm,
      by?.side === hero.side ? undefined : by,
      face,
      true,
      "none",
    );
    flingFrom(world, hero, { far: 26, secs: 0.6, high: 12 }, face);
  }
  for (const mob of world.mobs)
    if (gap(mob.x, mob.z, lot.x, lot.z) < GAS_RULE.size) hurtMob(world, mob, 999, by);
  for (const other of lotsNear(lot.x, lot.z, GAS_RULE.size))
    if (other !== lot && gap(other.x, other.z, lot.x, lot.z) < GAS_RULE.size)
      world.fuses.push({
        lot: other.id,
        tick: world.tick + 2 + Math.round(gap(other.x, other.z, lot.x, lot.z) / 6),
        by: by?.id ?? NOBODY,
        face: atan2(other.z - lot.z, other.x - lot.x),
      });
}

const TOUCH = 3;

export function lotAt(world: World, x: number, z: number): Lot | undefined {
  let best: Lot | undefined;
  let least = TOUCH;
  for (const lot of lotsNear(x, z, TOUCH)) {
    if (world.town[lot.id] === 0) continue;
    const { far } = nearestIn(lot, x, z);
    if (far >= least) continue;
    least = far;
    best = lot;
  }
  return best;
}

export function bitten(world: World, lot: Lot, harm: number, by: Hero, mouth: number): void {
  const was = world.lots[lot.id]!;
  if (was <= 0) return;
  const torn = lot.mass * (Math.min(was, harm) / lot.hp);
  world.torn[lot.id]! += torn;
  const at = { x: by.aimX, z: by.aimZ };
  const face = atan2(at.z - by.z, at.x - by.x);
  scattered(world, "town", (at.x + by.x) / 2, (at.z + by.z) / 2, torn * (1 - mouth));
  hurtLot(world, lot, harm, by, face, at);
  fed(world, by, torn * mouth, { lot: lot.id, ...at });
}

export function hurtLot(
  world: World,
  lot: Lot,
  harm: number,
  by: Hero | undefined,
  face: number,
  at: { x: number; z: number },
): boolean {
  const was = world.lots[lot.id]!;
  if (was <= 0) return true;
  if (lot.kind === "rail" && laden(world, lot)) return false;
  const now = Math.max(0, was - harm);
  world.lots[lot.id] = now;
  world.town[lot.id] = now <= 0 ? 0 : Math.max(1, Math.round((now / lot.hp) * 255));
  const power = Math.min(255, Math.round(harm));
  if (now > 0) {
    if (harm >= 8)
      cue(world, {
        kind: "crack",
        ago: 0,
        lot: lot.id,
        by: by?.id ?? NOBODY,
        x: at.x,
        z: at.z,
        face,
        power,
      });
    return false;
  }
  if (by) by.razed += 1;
  cue(world, { kind: "crumble", ago: 0, lot: lot.id, by: by?.id ?? NOBODY, face, power });
  dropped(world, lot, lot.mass - world.torn[lot.id]!, by, face);
  if (lot.kind === "gas") burst(world, lot, by);
  return true;
}

export function razed(
  world: World,
  area: Area,
  at: Spot,
  harm: number,
  by: Hero | undefined,
): number {
  const mid = area.form === "disc" ? (area.ahead ?? 0) : area.size / 2;
  const x = at.x + cos(at.face) * mid;
  const z = at.z + sin(at.face) * mid;
  const far = area.form === "disc" ? area.size : area.size / 2 + area.wide;
  const met = lotsNear(x, z, far)
    .filter((lot) => world.town[lot.id] !== 0 && touches(area, at, lot))
    .map((lot) => ({ lot, ...nearestIn(lot, at.x, at.z) }))
    .sort((one, two) => one.far - two.far || one.lot.id - two.lot.id)
    .slice(0, by?.act === "attack" ? CRUSH.bite : undefined);
  for (const { lot } of met) {
    const out = atan2(lot.z - at.z, lot.x - at.x);
    hurtLot(world, lot, harm, by, out, { x: at.x + cos(out) * 8, z: at.z + sin(out) * 8 });
  }
  return met.length;
}

export function stepFuses(world: World): void {
  if (!world.fuses.length) return;
  const due = world.fuses.filter((fuse) => fuse.tick <= world.tick);
  world.fuses = world.fuses.filter((fuse) => fuse.tick > world.tick);
  for (const fuse of due) {
    const lot = LOTS[fuse.lot]!;
    hurtLot(world, lot, 9999, world.heroes[fuse.by], fuse.face, lot);
  }
}

export function fused(world: World, area: Area, at: Spot, by: Hero, speed: number): void {
  for (const lot of lotsNear(
    at.x + (cos(at.face) * area.size) / 2,
    at.z + (sin(at.face) * area.size) / 2,
    area.size,
  ))
    if (world.town[lot.id]! > 0 && touches(area, at, lot)) {
      const far = gap(lot.x, lot.z, at.x, at.z);
      world.fuses.push({
        lot: lot.id,
        tick: world.tick + 1 + ticks(far / speed),
        by: by.id,
        face: atan2(lot.z - at.z, lot.x - at.x),
      });
    }
}

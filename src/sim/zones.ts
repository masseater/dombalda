import { gap } from "#/math.ts";
import { HERO_BODY, inside, MOB_IDS, ticks, WILD } from "#/rules/index.ts";
import { aidArea, strikeArea } from "./verbs.ts";
import { alive, reachable } from "./world.ts";
import type { World, Zone } from "./world.ts";

function touch(world: World, zone: Zone, part: Pick<Zone["spec"], "blow" | "help">): void {
  const by = zone.by < MOB_IDS ? world.heroes[zone.by] : undefined;
  if (part.blow)
    strikeArea(world, by, zone.side, zone.spec.area, part.blow, zone, zone.power, zone.act);
  if (part.help && by) aidArea(world, by, zone.spec.area, part.help, zone);
}

function stain(world: World, zone: Zone, strength: number): void {
  if (!zone.spec.paint || zone.side === WILD) return;
  const won = world.field.paint(zone.side, zone.x, zone.z, zone.spec.paint, strength);
  const by = world.heroes[zone.by];
  if (by) by.painted += won;
}

function pen(world: World, zone: Zone): void {
  zone.penned ??= world.heroes
    .filter(
      (foe) =>
        foe.side !== zone.side &&
        reachable(foe) &&
        inside(zone.spec.area, zone, foe.x, foe.z, HERO_BODY.radius),
    )
    .map((foe) => foe.id);
  const rim = zone.size - HERO_BODY.radius;
  for (const id of zone.penned) {
    const foe = world.heroes[id]!;
    const far = gap(foe.x, foe.z, zone.x, zone.z);
    if (!alive(foe) || far <= rim) continue;
    foe.x = zone.x + ((foe.x - zone.x) / far) * rim;
    foe.z = zone.z + ((foe.z - zone.z) / far) * rim;
  }
}

function tend(world: World, zone: Zone): boolean {
  const age = world.tick - zone.born;
  if (zone.spec.follow) {
    const by = world.heroes[zone.by];
    if (!by || !alive(by)) return false;
    zone.x = by.x;
    zone.z = by.z;
  }
  if (age === zone.arm) {
    stain(world, zone, 0.95);
    touch(world, zone, zone.spec);
  }
  if (zone.spec.cage && age >= zone.arm) pen(world, zone);
  const { every } = zone.spec;
  if (every && age > zone.arm && (age - zone.arm) % ticks(every.secs) === 0) {
    touch(world, zone, every);
    stain(world, zone, 0.5);
  }
  return age < Math.max(zone.arm, zone.last);
}

export function stepZones(world: World): void {
  world.zones = world.zones.filter((zone) => tend(world, zone));
}

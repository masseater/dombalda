import { ticks } from "#/rules/index.ts";
import { strikeArea } from "./verbs.ts";
import type { World, Zone } from "./world.ts";

function tend(world: World, zone: Zone): boolean {
  const age = world.tick - zone.born;
  const by = world.heroes[zone.by];
  if (!by) return false;
  if (age === zone.arm) {
    if (zone.spec.paint) world.field.paint(zone.side, zone.x, zone.z, zone.spec.paint, 0.95);
    if (zone.spec.blow) strikeArea(world, by, zone.spec.area, zone.spec.blow, zone, zone.power);
  }
  if (zone.spec.every && age > zone.arm && (age - zone.arm) % ticks(zone.spec.every.secs) === 0) {
    strikeArea(world, by, zone.spec.area, zone.spec.every.blow, zone, zone.power);
    if (zone.spec.paint) world.field.paint(zone.side, zone.x, zone.z, zone.spec.paint, 0.5);
  }
  return age < Math.max(zone.arm, zone.last);
}

export function stepZones(world: World): void {
  world.zones = world.zones.filter((zone) => tend(world, zone));
}

import { MOB_IDS, ticks, WILD } from "#/rules/index.ts";
import { aidArea, strikeArea } from "./verbs.ts";
import { alive } from "./world.ts";
import type { World, Zone } from "./world.ts";

function touch(world: World, zone: Zone, part: Pick<Zone["spec"], "blow" | "help">): void {
  const by = zone.by < MOB_IDS ? world.heroes[zone.by] : undefined;
  if (part.blow) strikeArea(world, by, zone.side, zone.spec.area, part.blow, zone, zone.power);
  if (part.help && by) aidArea(world, by, zone.spec.area, part.help, zone);
}

function stain(world: World, zone: Zone, strength: number): void {
  if (!zone.spec.paint || zone.side === WILD) return;
  const won = world.field.paint(zone.side, zone.x, zone.z, zone.spec.paint, strength);
  const by = world.heroes[zone.by];
  if (by) by.painted += won;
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

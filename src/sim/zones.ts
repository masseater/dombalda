import { clamp, cos, sin } from "#/math.ts";
import { EDGE, ticks } from "#/rules/index.ts";
import type { Area, Blow } from "#/rules/index.ts";
import { fused } from "./lots.ts";
import { smite } from "./verbs.ts";
import { alive } from "./world.ts";
import type { World, Zone } from "./world.ts";

function touch(world: World, zone: Zone, blow: Blow): void {
  const by = world.heroes[zone.by];
  if (!by) return;
  const area: Area = { form: zone.form, size: zone.size, wide: zone.wide };
  const at = { x: zone.x, z: zone.z, face: zone.face };
  const was = by.act;
  by.act = zone.act;
  smite(world, by, area, at, blow, zone.mass);
  by.act = was;
  if (zone.zone === "blast") fused(world, area, at, by, 150);
}

function tend(world: World, zone: Zone): boolean {
  const age = world.tick - zone.born;
  if (zone.spec.follow) {
    const by = world.heroes[zone.by];
    if (!by || !alive(by) || by.held > 0) return false;
    zone.x = clamp(by.x, -EDGE.x, EDGE.x);
    zone.z = clamp(by.z, -EDGE.z, EDGE.z);
    zone.face = by.face;
  }
  if (age === zone.arm && zone.spec.blow) touch(world, zone, zone.spec.blow);
  const { every } = zone.spec;
  if (every && age > zone.arm && age <= zone.last && (age - zone.arm) % ticks(every.secs) === 0) {
    if (zone.zone === "express") {
      const share = (age - zone.arm) / Math.max(1, zone.last - zone.arm);
      const far = zone.spec.area.size * share;
      const at = {
        x: zone.x + cos(zone.face) * far,
        z: zone.z + sin(zone.face) * far,
        face: zone.face,
      };
      const by = world.heroes[zone.by];
      if (by) {
        const step = (zone.spec.area.size * ticks(every.secs)) / Math.max(1, zone.last - zone.arm);
        smite(
          world,
          by,
          { form: "lane", size: step, wide: zone.wide, ahead: -step },
          at,
          every.blow,
          zone.mass,
        );
      }
    } else touch(world, zone, every.blow);
  }
  return age < Math.max(zone.arm, zone.last);
}

export function stepZones(world: World): void {
  world.zones = world.zones.filter((zone) => tend(world, zone));
}

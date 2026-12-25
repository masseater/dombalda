import { atan2, cos, gap, sin, wrapTurn } from "#/math.ts";
import type { Area, Spot } from "./kit.ts";
import { nearestIn } from "./town.ts";
import type { Lot } from "./town.ts";

export function inside(area: Area, at: Spot, x: number, z: number, radius: number): boolean {
  const ahead = area.ahead ?? 0;
  const ox = at.x + cos(at.face) * ahead;
  const oz = at.z + sin(at.face) * ahead;
  const dx = x - ox;
  const dz = z - oz;
  if (area.form === "disc") return gap(x, z, ox, oz) <= area.size + radius;
  if (area.form === "lane") {
    const along = dx * cos(at.face) + dz * sin(at.face);
    const across = dz * cos(at.face) - dx * sin(at.face);
    return (
      along >= -radius && along <= area.size + radius && Math.abs(across) <= area.wide + radius
    );
  }
  const far = gap(x, z, ox, oz);
  if (far > area.size + radius) return false;
  if (far < radius + 3) return true;
  const off = Math.abs(wrapTurn(atan2(dz, dx) - at.face));
  return off <= area.wide + atan2(radius, Math.sqrt(Math.max(1, far * far - radius * radius)));
}

export function touches(area: Area, at: Spot, lot: Lot): boolean {
  const near = nearestIn(lot, at.x, at.z);
  if (inside(area, at, near.x, near.z, 0)) return true;
  const steps = Math.max(1, Math.ceil(area.size / 9));
  for (let n = 1; n <= steps; n++) {
    const far = (area.size * n) / steps;
    const spot = nearestIn(lot, at.x + cos(at.face) * far, at.z + sin(at.face) * far);
    if (inside(area, at, spot.x, spot.z, 0)) return true;
  }
  return false;
}

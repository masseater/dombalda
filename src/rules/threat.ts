import { atan2, cos, gap, sin, wrapTurn } from "#/math.ts";
import type { Area } from "./kit.ts";

export function inside(
  area: Area,
  at: { x: number; z: number; face: number },
  x: number,
  z: number,
  radius: number,
): boolean {
  const dx = x - at.x;
  const dz = z - at.z;
  if (area.form === "disc") return gap(x, z, at.x, at.z) <= area.size + radius;
  if (area.form === "lane") {
    const along = dx * cos(at.face) + dz * sin(at.face);
    const across = dz * cos(at.face) - dx * sin(at.face);
    return (
      along >= -radius && along <= area.size + radius && Math.abs(across) <= area.wide + radius
    );
  }
  const far = gap(x, z, at.x, at.z);
  if (far > area.size + radius) return false;
  if (far < radius + 0.6) return true;
  const off = Math.abs(wrapTurn(atan2(dz, dx) - at.face));
  return off <= area.wide + atan2(radius, Math.sqrt(far * far - radius * radius));
}

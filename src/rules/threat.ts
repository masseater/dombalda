import { gap, wrapTurn } from "#/math.ts";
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
  if (area.form === "disc") return dx * dx + dz * dz <= (area.size + radius) ** 2;
  if (area.form === "lane") {
    const along = dx * Math.cos(at.face) + dz * Math.sin(at.face);
    const across = dz * Math.cos(at.face) - dx * Math.sin(at.face);
    return (
      along >= -radius && along <= area.size + radius && Math.abs(across) <= area.wide + radius
    );
  }
  const far = gap(x, z, at.x, at.z);
  if (far > area.size + radius) return false;
  if (far < radius + 0.6) return true;
  const off = Math.abs(wrapTurn(Math.atan2(dz, dx) - at.face));
  return off <= area.wide + Math.asin(Math.min(1, radius / far));
}

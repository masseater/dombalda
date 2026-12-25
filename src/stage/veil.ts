import type { Vector3 } from "three/webgpu";
import { clamp } from "#/math.ts";

export interface Solid {
  x: number;
  y: number;
  z: number;
  high: number;
  wide: number;
}

const GIRTH = 0.42;
const INSIDE = 1.25;
const SPAN = [0.04, 0.9] as const;

const soft = (t: number): number => {
  const s = clamp(t, 0, 1);
  return s * s * (3 - 2 * s);
};

export function hides(eye: Vector3, each: Solid, seen: Solid): number {
  const girth = each.wide * GIRTH;
  const [ex, ez] = [each.x - eye.x, each.z - eye.z];
  if (Math.hypot(ex, ez) < girth * INSIDE && eye.y < each.y + each.high * 1.1) return 1;
  const [dx, dz] = [seen.x - eye.x, seen.z - eye.z];
  const far = Math.hypot(dx, dz);
  const along = (ex * dx + ez * dz) / Math.max(1, far * far);
  if (along < SPAN[0] || along > SPAN[1]) return 0;
  const aside = Math.abs(ez * dx - ex * dz) / Math.max(1, far);
  const [side, half] = [seen.wide * GIRTH * along, seen.high * 0.5 * along];
  const across = (girth + side - aside) / (Math.min(girth, side) * 1.2);
  const line = eye.y + (seen.y + seen.high * 0.5 - eye.y) * along;
  const above = (each.y + each.high - (line - half)) / Math.max(1, half * 1.2);
  return soft(across) * soft(above);
}

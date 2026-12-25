import type { Vector3 } from "three/webgpu";
import { clamp } from "#/math.ts";

export const NEAR = [14, 26] as const;

interface Spot {
  x: number;
  y: number;
  z: number;
}

export const farFrom = (eye: Vector3, { x, y, z }: Spot): number =>
  Math.hypot(x - eye.x, y - eye.y, z - eye.z);

export function kept(far: number): number {
  const t = clamp((far - NEAR[0]) / (NEAR[1] - NEAR[0]), 0, 1);
  return t * t * (3 - 2 * t);
}

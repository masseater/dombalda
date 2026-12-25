import type { Vector3 } from "three/webgpu";
import type { Stance } from "./stance.ts";

export function inward({ x, z, lift, face, size }: Stance, at: Vector3, into: Vector3): Vector3 {
  const [c, s] = [Math.cos(face), Math.sin(face)];
  const [dx, dy, dz] = [at.x - x, at.y - lift, at.z - z];
  return into.set(dx * c + dz * s, dy, dz * c - dx * s).divideScalar(size);
}

export function outward({ x, z, lift, face, size }: Stance, at: Vector3, into: Vector3): Vector3 {
  const [c, s] = [Math.cos(face) * size, Math.sin(face) * size];
  return into.set(x + at.x * c - at.z * s, lift + at.y * size, z + at.x * s + at.z * c);
}

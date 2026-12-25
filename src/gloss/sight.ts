import { Vector3 } from "three/webgpu";
import type { Camera } from "three/webgpu";

export interface Patch {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const CORNERS = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;
const LEVEL = -0.04;
const ray = new Vector3();

export function sightOf(camera: Camera, y: number): Patch | undefined {
  const patch = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
  const eye = camera.position;
  for (const [u, v] of CORNERS) {
    ray.set(u, v, 0.5).unproject(camera).sub(eye).normalize();
    if (ray.y > LEVEL) return undefined;
    const reach = (y - eye.y) / ray.y;
    if (reach < 0) return undefined;
    patch.left = Math.min(patch.left, eye.x + ray.x * reach);
    patch.right = Math.max(patch.right, eye.x + ray.x * reach);
    patch.top = Math.min(patch.top, eye.z + ray.z * reach);
    patch.bottom = Math.max(patch.bottom, eye.z + ray.z * reach);
  }
  return patch;
}

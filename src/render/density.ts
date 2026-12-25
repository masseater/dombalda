import type { Camera } from "three/webgpu";

const TALL = 1440;

export const fit = (camera: Camera, tall: number): void => void (camera.userData["tall"] = tall);

export const density = (camera: Camera): number =>
  (((camera.userData["tall"] as number | undefined) ?? TALL) / 2) *
  camera.projectionMatrix.elements[5]!;

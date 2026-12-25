import { NeutralToneMapping, PCFShadowMap, WebGPURenderer } from "three/webgpu";
import type { PerspectiveCamera, Vector3 } from "three/webgpu";

export interface Gaze {
  turn: number;
  tilt: number;
  far: number;
  wide: number;
}

export async function rendererOn(
  canvas: HTMLCanvasElement,
  [wide, high]: readonly [number, number],
): Promise<WebGPURenderer> {
  const renderer = new WebGPURenderer({ canvas, antialias: false });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.setSize(wide, high);
  await renderer.init();
  return renderer;
}

export function gazeAt(heart: Vector3, camera: PerspectiveCamera, gaze: Gaze): void {
  const [turn, tilt] = [(gaze.turn * Math.PI) / 180, (gaze.tilt * Math.PI) / 180];
  camera.fov = gaze.wide;
  camera.position
    .set(Math.cos(turn) * Math.cos(tilt), Math.sin(tilt), Math.sin(turn) * Math.cos(tilt))
    .multiplyScalar(gaze.far)
    .add(heart);
  camera.lookAt(heart);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

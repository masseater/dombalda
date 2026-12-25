import { Group } from "three/webgpu";
import type { Camera, Object3D, Vector3, WebGPURenderer } from "three/webgpu";
import type { SkyLook } from "#/render/index.ts";

export interface Puff {
  x: number;
  y: number;
  z: number;
  size: number;
  driftX?: number;
  driftY?: number;
  driftZ?: number;
  secs?: number;
  tone?: "concrete" | "earth" | "smoke" | "steam";
}

export interface Burst {
  x: number;
  y: number;
  z: number;
  dirX?: number;
  dirY?: number;
  dirZ?: number;
  spread?: number;
  speed: number;
  count: number;
  size: number;
}

export class Effects {
  readonly object: Object3D = new Group();
  shake = 0;

  constructor(renderer: WebGPURenderer, look: SkyLook) {
    renderer;
    look;
  }

  puff(at: Puff): void {
    at;
  }

  rubble(at: Burst): void {
    at;
  }

  glass(at: Burst): void {
    at;
  }

  sparks(at: Burst): void {
    at;
  }

  flash(x: number, y: number, z: number, size: number): void {
    [x, y, z, size];
  }

  shock(x: number, y: number, z: number, size: number): void {
    [x, y, z, size];
  }

  arc(from: Vector3, to: Vector3, wide: number): void {
    [from, to, wide];
  }

  step(secs: number, camera: Camera): void {
    camera;
    this.shake = Math.max(0, this.shake - secs * 1.8);
  }
}

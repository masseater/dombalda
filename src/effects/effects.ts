import { Group } from "three/webgpu";
import type { Camera, Object3D, Vector3, WebGPURenderer } from "three/webgpu";
import type { HourLook } from "#/sky/index.ts";

export type Tone = "concrete" | "earth" | "smoke" | "steam";

export interface Puff {
  x: number;
  y: number;
  z: number;
  size: number;
  driftX?: number;
  driftY?: number;
  driftZ?: number;
  secs?: number;
  tone?: Tone;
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

export interface Blaze {
  x: number;
  y: number;
  z: number;
  size: number;
  secs?: number;
}

export interface Scar {
  x: number;
  z: number;
  size: number;
  face?: number;
  kind: "crack" | "crater" | "scorch" | "drag";
}

export type Streak = "dust" | "sparks" | "arc";

export class Effects {
  readonly object: Object3D = new Group();
  shake = 0;

  private constructor(_renderer: WebGPURenderer, _look: HourLook) {}

  static async open(renderer: WebGPURenderer, look: HourLook): Promise<Effects> {
    return await Promise.resolve(new Effects(renderer, look));
  }

  puff(_at: Puff): void {}

  rubble(_at: Burst): void {}

  glass(_at: Burst): void {}

  sparks(_at: Burst): void {}

  fire(_at: Blaze): void {}

  scar(_at: Scar): void {}

  flash(_x: number, _y: number, _z: number, _size: number): void {}

  shock(_x: number, _y: number, _z: number, _size: number): void {}

  arc(_from: Vector3, _to: Vector3, _wide: number): void {}

  trail(_owner: object, _at: Vector3, _wide: number, _streak: Streak): void {}

  thud(_x: number, _z: number, power: number): void {
    this.shake = Math.min(1, this.shake + power * 0.1);
  }

  step(secs: number, _camera: Camera): void {
    this.shake = Math.max(0, this.shake - secs * 1.8);
  }
}

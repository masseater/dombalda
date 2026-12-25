import { PerspectiveCamera, Vector3 } from "three/webgpu";
import { tint } from "#/rules/index.ts";
import type { Side } from "#/rules/index.ts";

export interface Shot {
  x: number;
  y: number;
  z: number;
  far: number;
  pitch: number;
  turn: number;
  fov: number;
  right?: number;
  up?: number;
}

const PITCH = (51 * Math.PI) / 180;
const FOV = 32;
const WIDE = 44;
const TALL = 27;

export class Eye {
  readonly camera = new PerspectiveCamera(FOV, 1, 2, 420);
  readonly #side: Side;
  readonly #at = new Vector3();
  #turn = 0;
  #far = 46;
  #placed = false;
  #width = 1;
  #height = 1;
  readonly #spare = new Vector3();

  constructor(side: Side) {
    this.#side = side;
  }

  get turn(): number {
    return this.#turn;
  }

  fit(width: number, height: number): void {
    this.#width = width;
    this.#height = height;
    const aspect = width / height;
    const upright = aspect < 0.9;
    const spread = 2 * Math.tan((FOV * Math.PI) / 360) * aspect;
    this.#far = upright ? Math.min(TALL / spread, 88) : Math.max(40, Math.min(58, WIDE / spread));
    this.#turn = (upright ? Math.PI / 2 : 0) + (tint(this.#side) > 0 ? 0 : Math.PI);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  follow(x: number, z: number, secs: number): void {
    if (!this.#placed) {
      this.#at.set(x, 0, z);
      this.#placed = true;
    }
    const share = 1 - Math.exp(-secs * 9);
    this.#at.x += (x - this.#at.x) * share;
    this.#at.z += (z - this.#at.z) * share;
    this.#aim(this.#at, this.#far, PITCH, this.#turn);
  }

  project(x: number, y: number, z: number): { x: number; y: number; seen: boolean } {
    const spot = this.#spare.set(x, y, z).project(this.camera);
    return {
      x: (spot.x * 0.5 + 0.5) * this.#width,
      y: (0.5 - spot.y * 0.5) * this.#height,
      seen: spot.z < 1 && Math.abs(spot.x) < 1.15 && Math.abs(spot.y) < 1.15,
    };
  }

  ground(px: number, py: number): { x: number; z: number } {
    const spot = this.#spare
      .set((px / this.#width) * 2 - 1, 1 - (py / this.#height) * 2, 0.5)
      .unproject(this.camera)
      .sub(this.camera.position);
    const reach = (0.6 - this.camera.position.y) / Math.min(-0.01, spot.y);
    return {
      x: this.camera.position.x + spot.x * reach,
      z: this.camera.position.z + spot.z * reach,
    };
  }

  hold(shot: Shot): void {
    if (this.camera.fov !== shot.fov) {
      this.camera.fov = shot.fov;
      this.camera.updateProjectionMatrix();
    }
    const { right = 0, up = 0 } = shot;
    this.camera.setViewOffset(
      this.#width,
      this.#height,
      -right * this.#width,
      up * this.#height,
      this.#width,
      this.#height,
    );
    this.#aim(new Vector3(shot.x, shot.y, shot.z), shot.far, shot.pitch, shot.turn);
  }

  #aim(at: Vector3, far: number, pitch: number, turn: number): void {
    const flat = Math.cos(pitch) * far;
    this.camera.position.set(
      at.x - Math.sin(turn) * flat,
      at.y + Math.sin(pitch) * far,
      at.z + Math.cos(turn) * flat,
    );
    this.camera.lookAt(at);
  }
}

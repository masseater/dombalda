import { PerspectiveCamera, Vector3 } from "three/webgpu";
import { ease, mix } from "#/math.ts";
import { tint } from "#/rules/index.ts";
import type { Side } from "#/rules/index.ts";
import { Tremor } from "./tremor.ts";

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

export interface Sweep {
  wide: number;
  gaze: number;
}

const PITCH = (51 * Math.PI) / 180;
const ABOVE = 0.86;
const FOV = 32;
const WIDE = 44;
const TALL = 27;
const HALL = 1100;
const LEAP = 16;
const LINGER = 1.1;
const PUNCH = 0.34;

export class Eye {
  readonly camera = new PerspectiveCamera(FOV, 1, 2, HALL);
  readonly tremor = new Tremor();
  readonly #side: Side;
  readonly #at = new Vector3();
  #turn = 0;
  #yaw = 0;
  #far = 46;
  #whole = 150;
  #placed = false;
  #away = 0;
  #punch = PUNCH;
  #width = 1;
  #height = 1;
  readonly #seen = new Vector3();
  readonly #spare = new Vector3();

  constructor(side: Side) {
    this.#side = side;
  }

  get turn(): number {
    return this.#turn;
  }

  get yaw(): number {
    return this.#yaw;
  }

  fit(width: number, height: number): void {
    this.#width = width;
    this.#height = height;
    const aspect = width / height;
    const upright = aspect < 0.9;
    const spread = 2 * Math.tan((FOV * Math.PI) / 360) * aspect;
    this.#far = upright ? Math.min(TALL / spread, 88) : Math.max(40, Math.min(58, WIDE / spread));
    this.#whole = upright ? 200 : 150;
    this.#turn = (upright ? Math.PI / 2 : 0) + (tint(this.#side) > 0 ? 0 : Math.PI);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  jolt(x: number, z: number, power: number): void {
    this.tremor.jolt(power, Math.hypot(x - this.#at.x, z - this.#at.z));
  }

  punch(): void {
    this.#punch = 0;
  }

  follow(x: number, z: number, secs: number, { wide, gaze }: Sweep): void {
    if (!this.#placed) {
      this.#at.set(x, 0, z);
      this.#placed = true;
    }
    const gone = Math.hypot(x - this.#at.x, z - this.#at.z);
    this.#away = gone > LEAP || (this.#away > 0 && gone > 2) ? this.#away + secs : 0;
    const pace = this.#away === 0 ? 9 : 3.4 * ease((this.#away - LINGER) / 0.8);
    const share = 1 - Math.exp(-secs * pace);
    this.#at.x += (x - this.#at.x) * share;
    this.#at.z += (z - this.#at.z) * share;
    this.#punch += secs;
    this.tremor.step(secs);
    const near = mix(1 - 0.07 * this.tremor.share, 1, ease(this.#punch / PUNCH));
    const far = this.#far * near * (1 + gaze * 0.16);
    this.#aim(
      this.#seen.set(this.#at.x * (1 - wide), gaze * 8.5, this.#at.z * (1 - wide)),
      far * (this.#whole / far) ** wide,
      mix(PITCH - gaze * 0.34, ABOVE, wide),
      this.#turn,
    );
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

  hold(shot: Shot, secs: number): void {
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
    this.#at.set(shot.x, 0, shot.z);
    this.tremor.step(secs);
    this.#aim(this.#seen.set(shot.x, shot.y, shot.z), shot.far, shot.pitch, shot.turn);
  }

  #aim(at: Vector3, far: number, pitch: number, turn: number): void {
    const { camera, tremor } = this;
    this.#yaw = turn;
    const near = Math.min(2, far * 0.14);
    const deep = Math.max(HALL, far + HALL * 0.8);
    if (camera.near !== near || camera.far !== deep) {
      camera.near = near;
      camera.far = deep;
      camera.updateProjectionMatrix();
    }
    const scale = far / 46;
    const side = tremor.side * scale;
    const flat = Math.cos(pitch) * far;
    const spot = this.#spare.set(
      at.x + Math.cos(turn) * side,
      at.y + tremor.rise * scale,
      at.z + Math.sin(turn) * side,
    );
    camera.position.set(
      spot.x - Math.sin(turn) * flat,
      spot.y + Math.sin(pitch) * far,
      spot.z + Math.cos(turn) * flat,
    );
    camera.lookAt(spot);
    if (tremor.roll !== 0) camera.rotateZ(tremor.roll);
    camera.updateMatrixWorld();
  }
}

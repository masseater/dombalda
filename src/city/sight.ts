import { Box3, Frustum, Matrix4, PerspectiveCamera, Vector3 } from "three/webgpu";
import type { Lot } from "#/rules/index.ts";

const STALE = { walk: 5, turn: Math.cos(0.055), lens: 1.5 } as const;
const SPARE = { lens: 14, side: 8, up: 9 } as const;
const LOWEST = 0.12;

export class Sight {
  readonly eye = new Vector3(0, -1e6, 0);
  readonly #lens = new PerspectiveCamera();
  readonly #frustum = new Frustum();
  readonly #matrix = new Matrix4();
  readonly #box = new Box3();
  readonly #way = new Vector3();
  readonly #now = new Vector3();
  readonly #sun = new Vector3(0, 1, 0);

  moved(camera: PerspectiveCamera): boolean {
    return (
      camera.position.distanceTo(this.eye) > STALE.walk ||
      camera.getWorldDirection(this.#now).dot(this.#way) < STALE.turn ||
      Math.abs(camera.fov + SPARE.lens - this.#lens.fov) > STALE.lens
    );
  }

  aim(camera: PerspectiveCamera, sun: Vector3): void {
    const lens = this.#lens;
    this.eye.copy(camera.position);
    camera.getWorldDirection(this.#way);
    this.#sun.copy(sun);
    lens.fov = camera.fov + SPARE.lens;
    lens.aspect = camera.aspect;
    lens.near = camera.near;
    lens.far = camera.far;
    lens.updateProjectionMatrix();
    lens.position.copy(camera.position);
    lens.quaternion.copy(camera.quaternion);
    lens.updateMatrixWorld();
    this.#matrix.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse);
    this.#frustum.setFromProjectionMatrix(this.#matrix);
  }

  far({ x, z, w, d }: Lot): number {
    return Math.max(1, Math.hypot(x - this.eye.x, z - this.eye.z) - Math.hypot(w, d) / 2);
  }

  sees(lot: Lot): boolean {
    return this.#meets(lot, 0, 0);
  }

  shaded(lot: Lot): boolean {
    const long = lot.h / Math.max(this.#sun.y, LOWEST);
    return this.#meets(lot, -this.#sun.x * long, -this.#sun.z * long);
  }

  #meets({ x, z, w, d, h }: Lot, toX: number, toZ: number): boolean {
    const [wide, deep] = [w / 2 + SPARE.side, d / 2 + SPARE.side];
    this.#box.min.set(x - wide + Math.min(0, toX), 0, z - deep + Math.min(0, toZ));
    this.#box.max.set(x + wide + Math.max(0, toX), h + SPARE.up, z + deep + Math.max(0, toZ));
    return this.#frustum.intersectsBox(this.#box);
  }
}

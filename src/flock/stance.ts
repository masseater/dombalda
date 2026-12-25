import { Matrix4, Quaternion, Vector3 } from "three/webgpu";

const UP = new Vector3(0, 1, 0);
const AHEAD = new Vector3(1, 0, 0);

export class Stance {
  readonly #matrix = new Matrix4();
  readonly #spot = new Vector3();
  readonly #turn = new Quaternion();
  readonly #tilt = new Quaternion();
  readonly #size = new Vector3();
  readonly #way = new Vector3();

  at(x: number, y: number, z: number): this {
    this.#spot.set(x, y, z);
    this.#turn.identity();
    this.#size.setScalar(1);
    return this;
  }

  turn(angle: number, axis = UP): this {
    this.#turn.multiply(this.#tilt.setFromAxisAngle(axis, angle));
    return this;
  }

  along(x: number, y: number, z: number): this {
    this.#turn.setFromUnitVectors(AHEAD, this.#way.set(x, y, z).normalize());
    return this;
  }

  size(x: number, y = x, z = x): this {
    this.#size.set(x, y, z);
    return this;
  }

  get matrix(): Matrix4 {
    return this.#matrix.compose(this.#spot, this.#turn, this.#size);
  }
}

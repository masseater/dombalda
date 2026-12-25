import { Vector3 } from "three/webgpu";

const STEP = 1 / 90;

export interface Hang {
  long: number;
  round: number;
  pull: number;
  drag: number;
}

export class Pendulum {
  readonly at = new Vector3();
  readonly #way = new Vector3();
  readonly #last = new Vector3();
  readonly #hook = new Vector3();
  readonly #was = new Vector3();
  #placed = false;

  reset(): void {
    this.#placed = false;
  }

  kick(x: number, y: number, z: number): void {
    this.#way.x += x;
    this.#way.y += y;
    this.#way.z += z;
  }

  step(hook: Vector3, { long, round, pull, drag }: Hang, secs: number): Vector3 {
    const { at } = this;
    if (!this.#placed) {
      at.copy(hook).y -= long;
      this.#way.set(0, 0, 0);
      this.#was.copy(hook);
      this.#placed = true;
    }
    if (secs <= 0) return at;
    const steps = Math.min(8, Math.ceil(secs / STEP));
    const each = Math.min(secs, 0.1) / steps;
    for (let i = 1; i <= steps; i++) {
      this.#hook.lerpVectors(this.#was, hook, i / steps);
      this.#last.copy(at);
      this.#way.y -= pull * each;
      this.#way.multiplyScalar(Math.exp(-drag * each));
      at.addScaledVector(this.#way, each);
      const gone = at.distanceTo(this.#hook);
      if (gone > long)
        at.sub(this.#hook)
          .multiplyScalar(long / gone)
          .add(this.#hook);
      if (at.y < round) at.y = round;
      this.#way.subVectors(at, this.#last).divideScalar(each);
    }
    this.#was.copy(hook);
    return at;
  }
}

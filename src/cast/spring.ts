import { Vector3 } from "three/webgpu";

const STEP = 1 / 120;

export class Spring {
  value: number;
  speed = 0;
  readonly #stiff: number;
  readonly #damp: number;

  constructor(stiff: number, damp: number, value = 0) {
    this.#stiff = stiff;
    this.#damp = damp * 2 * Math.sqrt(stiff);
    this.value = value;
  }

  kick(by: number): void {
    this.speed += by;
  }

  to(goal: number, secs: number): number {
    for (let left = Math.min(secs, 0.1); left > 0; left -= STEP) {
      const step = Math.min(left, STEP);
      this.speed += ((goal - this.value) * this.#stiff - this.speed * this.#damp) * step;
      this.value += this.speed * step;
    }
    return this.value;
  }
}

export class Swing {
  readonly value = new Vector3();
  readonly #each: readonly [Spring, Spring, Spring];

  constructor(stiff: number, damp: number) {
    const one = () => new Spring(stiff, damp);
    this.#each = [one(), one(), one()];
  }

  kick(x: number, y: number, z: number): void {
    [x, y, z].forEach((by, i) => {
      this.#each[i]!.kick(by);
    });
  }

  to(x: number, y: number, z: number, secs: number): Vector3 {
    const [a, b, c] = this.#each;
    return this.value.set(a.to(x, secs), b.to(y, secs), c.to(z, secs));
  }
}

import { chase, clamp } from "#/math.ts";

const MOST = 24;

export class Motion {
  vx = 0;
  vz = 0;
  far = 0;
  #x = Number.NaN;
  #z = Number.NaN;

  get speed(): number {
    return Math.hypot(this.vx, this.vz);
  }

  follow(x: number, z: number, secs: number): void {
    if (!Number.isNaN(this.#x) && secs > 0) {
      const step = Math.hypot(x - this.#x, z - this.#z);
      if (step < 4) this.far += step;
      this.vx = chase(this.vx, clamp((x - this.#x) / secs, -MOST, MOST), 10, secs);
      this.vz = chase(this.vz, clamp((z - this.#z) / secs, -MOST, MOST), 10, secs);
    }
    this.#x = x;
    this.#z = z;
  }
}

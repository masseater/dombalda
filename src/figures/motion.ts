import { chase, clamp } from "#/math.ts";

const MOST = 24;

export class Motion {
  vx = 0;
  vz = 0;
  #x = Number.NaN;
  #z = Number.NaN;

  get speed(): number {
    return Math.hypot(this.vx, this.vz);
  }

  follow(x: number, z: number, secs: number): void {
    if (!Number.isNaN(this.#x) && secs > 0) {
      this.vx = chase(this.vx, clamp((x - this.#x) / secs, -MOST, MOST), 8, secs);
      this.vz = chase(this.vz, clamp((z - this.#z) / secs, -MOST, MOST), 8, secs);
    }
    this.#x = x;
    this.#z = z;
  }
}

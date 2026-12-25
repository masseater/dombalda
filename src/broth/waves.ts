import { clamp, sampled } from "#/math.ts";
import type { Arena } from "#/rules/index.ts";

export const CELLS = 176;
export const STEEP = 0.8;
const N = CELLS;
const STEP = 1 / 40;

export interface Stirrer {
  x: number;
  z: number;
  vx: number;
  vz: number;
  size: number;
  shade: number;
}

export class Waves {
  readonly span: number;
  readonly pixels = new Uint8Array(N * N * 4);
  readonly #cell: number;
  readonly #inside = new Uint8Array(N * N);
  readonly #still: Float32Array;
  #high = new Float32Array(N * N);
  #past = new Float32Array(N * N);
  #dye = new Float32Array(N * N);
  #goal = new Float32Array(N * N);
  #shade = new Float32Array(N * N);
  #spare = 0;
  #soup: Uint8Array | undefined;

  constructor(arena: Arena) {
    this.span = arena.radius * 1.03;
    this.#cell = (this.span * 2) / N;
    this.#still = new Float32Array(N * N).fill(1);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const x = this.#place(i);
        const z = this.#place(j);
        const at = j * N + i;
        const out = Math.sqrt(x * x + z * z);
        if (out < arena.radius) this.#inside[at] = 1;
        let shade = clamp((arena.radius - out) / 5, 0, 1) * 0.35 + 0.65;
        for (const rock of arena.rocks)
          shade *=
            1 - 0.45 * clamp(1 - (Math.hypot(x - rock.x, z - rock.z + 0.8) - rock.r) / 1.8, 0, 1);
        for (const post of arena.posts)
          shade *= 1 - 0.4 * clamp(1 - (Math.hypot(x - post.x, z - post.z + 0.8) - 2) / 2.4, 0, 1);
        this.#still[at] = shade;
        this.#dye[at] = arena.start(x, z);
        this.#goal[at] = this.#dye[at]!;
      }
  }

  #place(cell: number): number {
    return (cell + 0.5) * this.#cell - this.span;
  }

  follow(soup: Uint8Array, radius: number): void {
    if (soup === this.#soup) return;
    this.#soup = soup;
    const cells = Math.sqrt(soup.length);
    const scale = cells / (radius * 2);
    for (let j = 0; j < N; j++) {
      const fz = clamp((this.#place(j) + radius) * scale - 0.5, 0, cells - 1.001);
      const iz = Math.floor(fz);
      const sz = fz - iz;
      for (let i = 0; i < N; i++) {
        const fx = clamp((this.#place(i) + radius) * scale - 0.5, 0, cells - 1.001);
        const ix = Math.floor(fx);
        const sx = fx - ix;
        const row = iz * cells + ix;
        const value =
          (soup[row]! * (1 - sx) + soup[row + 1]! * sx) * (1 - sz) +
          (soup[row + cells]! * (1 - sx) + soup[row + cells + 1]! * sx) * sz;
        this.#goal[j * N + i] = value / 7.5 - 1;
      }
    }
  }

  splash(x: number, z: number, size: number, power: number): void {
    this.#around(x, z, size, (at, near) => {
      this.#high[at]! -= power * Math.sin(near * Math.PI);
    });
  }

  dye(x: number, z: number, size: number, value: 1 | -1): void {
    this.#around(x, z, size, (at, near) => {
      this.#dye[at]! += (value - this.#dye[at]!) * Math.min(1, near * 3);
    });
  }

  #around(x: number, z: number, size: number, each: (at: number, near: number) => void): void {
    const low = Math.max(1, Math.floor((x - size + this.span) / this.#cell));
    const high = Math.min(N - 2, Math.ceil((x + size + this.span) / this.#cell));
    const top = Math.max(1, Math.floor((z - size + this.span) / this.#cell));
    const bottom = Math.min(N - 2, Math.ceil((z + size + this.span) / this.#cell));
    for (let j = top; j <= bottom; j++)
      for (let i = low; i <= high; i++) {
        const near = 1 - Math.hypot(this.#place(i) - x, this.#place(j) - z) / size;
        if (near > 0) each(j * N + i, near);
      }
  }

  #sample(field: Float32Array, x: number, z: number): number {
    return sampled(
      field,
      N,
      (x + this.span) / this.#cell - 0.5,
      (z + this.span) / this.#cell - 0.5,
    );
  }

  #ripple(): void {
    const high = this.#high;
    const past = this.#past;
    for (let j = 1; j < N - 1; j++)
      for (let i = 1; i < N - 1; i++) {
        const at = j * N + i;
        if (!this.#inside[at]) {
          past[at] = 0;
          continue;
        }
        const around = (high[at - 1]! + high[at + 1]! + high[at - N]! + high[at + N]!) * 0.5;
        past[at] = (around - past[at]!) * 0.968;
      }
    this.#high = past;
    this.#past = high;
  }

  update(secs: number, stirrers: readonly Stirrer[]): void {
    this.#spare = Math.min(this.#spare + secs, 0.12);
    while (this.#spare >= STEP) {
      this.#spare -= STEP;
      for (const each of stirrers) {
        const speed = Math.hypot(each.vx, each.vz);
        if (speed > 0.4) {
          const push = Math.min(speed, 16) * 0.0062 * each.size;
          this.splash(
            each.x + (each.vx / speed) * 0.5,
            each.z + (each.vz / speed) * 0.5,
            each.size * 0.9,
            -push,
          );
          this.splash(
            each.x - (each.vx / speed) * 0.7,
            each.z - (each.vz / speed) * 0.7,
            each.size * 0.9,
            push,
          );
          this.#drag(each);
        }
      }
      this.#ripple();
    }
    const pull = Math.min(1, secs * 1.5);
    for (let at = 0; at < N * N; at++) this.#dye[at]! += (this.#goal[at]! - this.#dye[at]!) * pull;
    this.#shade.set(this.#still);
    for (const each of stirrers)
      if (each.shade > 0)
        this.#around(each.x, each.z + 0.5, each.size * 1.9, (at, near) => {
          this.#shade[at]! *= 1 - each.shade * Math.min(1, near * 1.7);
        });
    this.#pack();
  }

  #drag(each: Stirrer): void {
    const reach = each.size * 1.7;
    const next: [number, number][] = [];
    this.#around(each.x, each.z, reach, (at, near) => {
      const x = this.#place(at % N);
      const z = this.#place(Math.floor(at / N));
      const share = Math.min(1, near * 1.6) * STEP * 0.85;
      next.push([at, this.#sample(this.#dye, x - each.vx * share, z - each.vz * share)]);
    });
    for (const [at, value] of next) this.#dye[at] = value;
  }

  #pack(): void {
    const pixels = this.pixels;
    const high = this.#high;
    const slope = 127 / (STEEP * this.#cell * 2);
    for (let j = 1; j < N - 1; j++)
      for (let i = 1; i < N - 1; i++) {
        const at = j * N + i;
        const to = at * 4;
        pixels[to] = clamp(127.5 + (high[at + 1]! - high[at - 1]!) * slope, 0, 255);
        pixels[to + 1] = clamp(127.5 + (high[at + N]! - high[at - N]!) * slope, 0, 255);
        pixels[to + 2] = clamp((this.#dye[at]! + 1) * 127.5, 0, 255);
        pixels[to + 3] = clamp(this.#shade[at]! * 255, 0, 255);
      }
  }
}

import { clamp, sampled } from "#/math.ts";
import { SOUP, tint } from "#/rules/index.ts";
import type { Arena, Side } from "#/rules/index.ts";

const N = SOUP.cells;
const SHADES = 64;
const FIRST = 48;

export class Soup {
  readonly #radius: number;
  readonly #size: number;
  readonly #inside: Uint8Array;
  #cells = new Float32Array(N * N);
  #next = new Float32Array(N * N);
  #count = 0;

  constructor(arena: Arena, stain?: string) {
    this.#radius = arena.radius;
    this.#size = (arena.radius * 2) / N;
    this.#inside = new Uint8Array(N * N);
    const rim = arena.radius + this.#size;
    for (let at = 0; at < N * N; at++) {
      const x = this.#place(at % N);
      const z = this.#place(Math.floor(at / N));
      this.#cells[at] = stain
        ? ((stain.charCodeAt(at) - FIRST) / (SHADES - 1)) * 2 - 1
        : arena.start(x, z);
      if (x * x + z * z <= rim * rim) this.#inside[at] = 1;
      this.#count += this.#inside[at]!;
    }
  }

  #place(cell: number): number {
    return (cell + 0.5) * this.#size - this.#radius;
  }

  at(x: number, z: number): number {
    return sampled(
      this.#cells,
      N,
      (x + this.#radius) / this.#size - 0.5,
      (z + this.#radius) / this.#size - 0.5,
    );
  }

  paint(side: Side, x: number, z: number, size: number, strength: number): number {
    const goal = tint(side);
    let won = 0;
    const cell = this.#size;
    const low = Math.max(0, Math.floor((x - size + this.#radius) / cell));
    const high = Math.min(N - 1, Math.floor((x + size + this.#radius) / cell));
    const top = Math.max(0, Math.floor((z - size + this.#radius) / cell));
    const bottom = Math.min(N - 1, Math.floor((z + size + this.#radius) / cell));
    for (let iz = top; iz <= bottom; iz++)
      for (let ix = low; ix <= high; ix++) {
        const dx = this.#place(ix) - x;
        const dz = this.#place(iz) - z;
        const near = 1 - Math.sqrt(dx * dx + dz * dz) / size;
        if (near <= 0) continue;
        const at = iz * N + ix;
        const share = Math.min(1, strength * Math.min(1, near * 2));
        const before = this.#cells[at]!;
        const after = before + (goal - before) * share;
        this.#cells[at] = after;
        if (before * goal <= 0 && after * goal > 0) won += this.#inside[at]!;
      }
    return won * cell * cell;
  }

  settle(secs: number): void {
    const cells = this.#cells;
    const next = this.#next;
    const spread = (SOUP.spread * secs) / (this.#size * this.#size);
    const pull = SOUP.settle * secs;
    for (let iz = 0; iz < N; iz++)
      for (let ix = 0; ix < N; ix++) {
        const at = iz * N + ix;
        const c = cells[at]!;
        const left = ix > 0 ? cells[at - 1]! : c;
        const right = ix < N - 1 ? cells[at + 1]! : c;
        const up = iz > 0 ? cells[at - N]! : c;
        const down = iz < N - 1 ? cells[at + N]! : c;
        next[at] = clamp(
          c + spread * (left + right + up + down - 4 * c) + pull * c * (1 - c * c),
          -1,
          1,
        );
      }
    this.#cells = next;
    this.#next = cells;
  }

  share(): number {
    let red = 0;
    for (let at = 0; at < N * N; at++) if (this.#inside[at] && this.#cells[at]! > 0) red++;
    return red / this.#count;
  }

  stain(): string {
    const shades = Array.from(this.#cells, (cell) =>
      String.fromCharCode(FIRST + Math.round(((cell + 1) / 2) * (SHADES - 1))),
    );
    return shades.join("");
  }

  pack(): Uint8Array {
    const packed = new Uint8Array(N * N);
    for (let at = 0; at < N * N; at++)
      packed[at] = this.#inside[at] ? Math.round((this.#cells[at]! + 1) * 7.5) : 0;
    return packed;
  }
}

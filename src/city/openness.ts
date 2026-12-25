import { DataTexture, LinearFilter, RGBAFormat, UnsignedByteType } from "three/webgpu";
import { EDGE, LOTS } from "#/rules/index.ts";
import type { Lot } from "#/rules/index.ts";

const CELL = 2;
const WIDE = Math.ceil((EDGE.x * 2) / CELL) + 8;
const DEEP = Math.ceil((EDGE.z * 2) / CELL) + 8;
const STEPS = [1, 2, 3.5, 6, 10, 16, 25] as const;
const WAYS = Array.from({ length: 10 }, (_, n) => {
  const turn = ((n + 0.35) / 10) * Math.PI * 2;
  return [Math.cos(turn), Math.sin(turn)] as const;
});

export const MAP = { cell: CELL, wide: WIDE, deep: DEEP } as const;

const columnOf = (x: number): number => (x + (WIDE * CELL) / 2) / CELL;
const rowOf = (z: number): number => (z + (DEEP * CELL) / 2) / CELL;

export class Openness {
  readonly heights = new Float32Array(WIDE * DEEP);
  readonly #data = new Uint8Array(WIDE * DEEP * 4);
  readonly texture = new DataTexture(this.#data, WIDE, DEEP, RGBAFormat, UnsignedByteType);

  constructor() {
    this.texture.magFilter = this.texture.minFilter = LinearFilter;
  }

  highAt(x: number, z: number): number {
    const [i, k] = [Math.floor(columnOf(x)), Math.floor(rowOf(z))];
    if (i < 0 || k < 0 || i >= WIDE || k >= DEEP) return 0;
    return this.heights[k * WIDE + i]!;
  }

  raise({ x, z, w, d }: Lot, high: number): void {
    for (let k = Math.round(rowOf(z - d / 2)); k < rowOf(z + d / 2) - 0.4; k++)
      for (let i = Math.round(columnOf(x - w / 2)); i < columnOf(x + w / 2) - 0.4; i++)
        this.heights[k * WIDE + i] = high;
  }

  reset(high: (lot: Lot) => number): void {
    this.heights.fill(0);
    this.#data.fill(0);
    for (const lot of LOTS) this.raise(lot, high(lot));
    this.#open(0, WIDE, 0, DEEP);
  }

  fell(lot: Lot, high: number, reach: number): void {
    this.raise(lot, high);
    const [i, k] = [Math.round(columnOf(lot.x)), Math.round(rowOf(lot.z))];
    const wide = Math.ceil((Math.max(lot.w, lot.d) / 2 + reach) / CELL);
    for (let row = Math.max(0, k - wide); row < Math.min(DEEP, k + wide); row++)
      for (let column = Math.max(0, i - wide); column < Math.min(WIDE, i + wide); column++) {
        const far = Math.hypot(column - i, row - k) / wide;
        const at = (row * WIDE + column) * 4 + 1;
        this.#data[at] = Math.max(this.#data[at]!, 255 * Math.max(0, 1 - far) ** 0.7);
      }
    const span = wide + 14;
    this.#open(
      Math.max(0, i - span),
      Math.min(WIDE, i + span),
      Math.max(0, k - span),
      Math.min(DEEP, k + span),
    );
  }

  #open(i0: number, i1: number, k0: number, k1: number): void {
    const { heights } = this;
    for (let k = k0; k < k1; k++)
      for (let i = i0; i < i1; i++) {
        let open = 0;
        const own = heights[k * WIDE + i]!;
        if (own <= 3)
          for (const [c, s] of WAYS) {
            let steep = 0;
            for (const far of STEPS) {
              const [x, z] = [Math.floor(i + 0.5 + c * far), Math.floor(k + 0.5 + s * far)];
              if (x < 0 || z < 0 || x >= WIDE || z >= DEEP) break;
              steep = Math.max(steep, heights[z * WIDE + x]! / (far * CELL));
            }
            open += 1 / (1 + steep * steep);
          }
        this.#data[(k * WIDE + i) * 4] = (open / WAYS.length) * 255;
        this.#data[(k * WIDE + i) * 4 + 3] = 255;
      }
    this.texture.needsUpdate = true;
  }
}

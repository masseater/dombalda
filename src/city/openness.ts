import { texture, vec2 } from "three/tsl";
import { DataTexture, LinearFilter, RGBAFormat, UnsignedByteType } from "three/webgpu";
import { f4 } from "#/render/index.ts";
import type { F2, F4 } from "#/render/index.ts";
import { EDGE, LOTS } from "#/rules/index.ts";
import type { Lot } from "#/rules/index.ts";

const CELL = 2;
const WIDE = Math.ceil((EDGE.x * 2) / CELL) + 8;
const DEEP = Math.ceil((EDGE.z * 2) / CELL) + 8;
const STEPS = [1, 2, 3.5, 6, 10, 16, 25] as const;
const [LITTER, FIRE, POWER] = [1, 2, 3] as const;
const WARMTH = 27;
const POOL = 14;
const WAYS = Array.from({ length: 10 }, (_, n) => {
  const turn = ((n + 0.35) / 10) * Math.PI * 2;
  return [Math.cos(turn), Math.sin(turn)] as const;
});

export const burning = ({ id, kind }: Lot): boolean => kind !== "rail" && id % 6 === 2;

const columnOf = (x: number): number => (x + (WIDE * CELL) / 2) / CELL;
const rowOf = (z: number): number => (z + (DEEP * CELL) / 2) / CELL;

export class Openness {
  readonly heights = new Float32Array(WIDE * DEEP);
  readonly #data = new Uint8Array(WIDE * DEEP * 4);
  readonly texture = new DataTexture(this.#data, WIDE, DEEP, RGBAFormat, UnsignedByteType);

  constructor() {
    this.texture.magFilter = this.texture.minFilter = LinearFilter;
    this.#blank();
  }

  #blank(): void {
    this.#data.fill(0);
    for (let at = POWER; at < this.#data.length; at += 4) this.#data[at] = 255;
  }

  raise({ x, z, w, d }: Lot, high: number): void {
    for (let k = Math.round(rowOf(z - d / 2)); k < rowOf(z + d / 2) - 0.4; k++)
      for (let i = Math.round(columnOf(x - w / 2)); i < columnOf(x + w / 2) - 0.4; i++)
        this.heights[k * WIDE + i] = high;
  }

  seen(at: F2): F4 {
    const [x, z] = [at.x.div(WIDE * CELL).add(0.5), at.y.div(DEEP * CELL).add(0.5)];
    return f4(texture(this.texture, vec2(x, z)));
  }

  reset(high: (lot: Lot) => number, down: (lot: Lot) => boolean): void {
    this.heights.fill(0);
    this.#blank();
    for (const lot of LOTS) {
      this.raise(lot, high(lot));
      if (down(lot)) this.#litter(lot);
    }
    this.#open(0, WIDE, 0, DEEP);
  }

  fell(lot: Lot, high: number): void {
    this.raise(lot, high);
    this.#litter(lot);
    const [i, k] = [Math.round(columnOf(lot.x)), Math.round(rowOf(lot.z))];
    const span = Math.ceil(Math.max(lot.w, lot.d) / 2 / CELL) + 18;
    this.#open(
      Math.max(0, i - span),
      Math.min(WIDE, i + span),
      Math.max(0, k - span),
      Math.min(DEEP, k + span),
    );
  }

  #brush(
    { x, z, w, d }: Pick<Lot, "x" | "z" | "w" | "d">,
    reach: number,
    tone: (off: number, old: number) => number,
    channel: number,
  ): void {
    const [i0, i1] = [columnOf(x - w / 2 - reach), columnOf(x + w / 2 + reach)].map(Math.floor);
    const [k0, k1] = [rowOf(z - d / 2 - reach), rowOf(z + d / 2 + reach)].map(Math.floor);
    for (let k = Math.max(0, k0!); k <= Math.min(DEEP - 1, k1!); k++)
      for (let i = Math.max(0, i0!); i <= Math.min(WIDE - 1, i1!); i++) {
        const px = (i + 0.5) * CELL - (WIDE * CELL) / 2 - x;
        const pz = (k + 0.5) * CELL - (DEEP * CELL) / 2 - z;
        const off = Math.hypot(
          Math.max(0, Math.abs(px) - w / 2),
          Math.max(0, Math.abs(pz) - d / 2),
        );
        const at = (k * WIDE + i) * 4 + channel;
        this.#data[at] = tone(Math.max(0, 1 - off / reach), this.#data[at]!);
      }
    this.texture.needsUpdate = true;
  }

  strew(x: number, z: number, w: number, d: number, reach: number, most: number): void {
    this.#brush({ x, z, w, d }, reach, (near, old) => Math.max(old, most * near * 255), LITTER);
  }

  dim(x: number, z: number): void {
    this.#brush(
      { x, z, w: 4, d: 4 },
      POOL,
      (near, old) => old * (1 - Math.min(1, near * 2.2)),
      POWER,
    );
  }

  #litter(lot: Lot): void {
    const { x, z, w, d, h } = lot;
    this.strew(x, z, w, d, 4 + Math.min(8, h * 0.14), 0.9);
    if (burning(lot))
      this.#brush(
        { x, z, w: 3, d: 3 },
        WARMTH,
        (near, old) => Math.max(old, near ** 3 * 255),
        FIRE,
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
      }
    this.texture.needsUpdate = true;
  }
}

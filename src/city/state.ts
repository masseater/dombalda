import { int, ivec2, select, textureLoad, vec3, vec4 } from "three/tsl";
import {
  DataTexture,
  FloatType,
  NearestFilter,
  Quaternion,
  RGBAFormat,
  Vector3,
} from "three/webgpu";
import { LOTS } from "#/rules/index.ts";
import { f1, f3, f4 } from "#/render/index.ts";
import type { F1, F3, F4 } from "#/render/index.ts";
import { spun } from "./tsl.ts";

export const NOWHERE = LOTS.length;
export const HOLES = 8;
const WIDEST = 17;

const ROW = { head: 0, group: 1, center: 5, grid: 6, veil: 7, holes: 8 } as const;
const WIDE = LOTS.length + 1;
const HIGH = ROW.holes + HOLES;

export const LOOSE = { torn: 1, stub: 2, split: 3 } as const;

export interface Storeys {
  ground: number;
  story: number;
}

export const SPAN = 3.4;

export interface Hole {
  x: number;
  y: number;
  z: number;
  size: number;
}

export interface Group {
  at: Vector3;
  turn: Quaternion;
  squash: number;
}

export const still = (id: number): Group => ({
  at: new Vector3(LOTS[id]?.x ?? 0, 0, LOTS[id]?.z ?? 0),
  turn: new Quaternion(),
  squash: 1,
});

export interface Posed {
  at: F3;
  turn: F4;
}

export class LotState {
  readonly holes: Hole[][] = LOTS.map(() => []);
  readonly #data = new Float32Array(WIDE * HIGH * 4);
  readonly #texture = new DataTexture(this.#data, WIDE, HIGH, RGBAFormat, FloatType);

  constructor(storeys: readonly Storeys[]) {
    this.#texture.magFilter = this.#texture.minFilter = NearestFilter;
    for (const lot of LOTS) {
      const { id, x, z, w, d } = lot;
      const { ground, story } = storeys[id]!;
      const [across, along] = [w, d].map((wide) => wide / Math.max(1, Math.round(wide / SPAN)));
      this.#put(id, ROW.center, x, z, ground, story);
      this.#put(id, ROW.grid, x - w / 2, z - d / 2, across!, along!);
      this.rest(id);
    }
    this.#put(NOWHERE, ROW.head, 0, 1e6, 0, 0);
  }

  #put(lot: number, row: number, ...values: readonly number[]): void {
    this.#data.set(values, (row * WIDE + lot) * 4);
    this.#texture.needsUpdate = true;
  }

  rest(lot: number): void {
    this.holes[lot] = [];
    this.#put(lot, ROW.head, 0, 1e6, 0, 0);
    this.veil(lot, 0, 0);
  }

  veil(lot: number, fade: number, open: number): void {
    this.#put(lot, ROW.veil, fade, open, LOTS[lot]!.h, 0);
  }

  bore(lot: number, hole: Hole): void {
    const own = this.holes[lot]!;
    const near = own.find(
      (each) => Math.hypot(each.x - hole.x, each.y - hole.y, each.z - hole.z) < each.size * 0.8,
    );
    if (near) {
      near.size = Math.min(WIDEST, Math.cbrt(near.size ** 3 + hole.size ** 3 * 0.8));
      near.x += (hole.x - near.x) * 0.3;
      near.y += (hole.y - near.y) * 0.3;
      near.z += (hole.z - near.z) * 0.3;
    } else if (own.length < HOLES) own.push({ ...hole });
    else own[0] = { ...hole };
    own.forEach(({ x, y, z, size }, n) => this.#put(lot, ROW.holes + n, x, y, z, size));
    this.#data[lot * 4] = own.length;
  }

  pose(
    lot: number,
    breakAt: number,
    groups: readonly Group[],
    strain: number,
    loose: number = LOOSE.torn,
  ): void {
    this.#put(lot, ROW.head, this.holes[lot]!.length, breakAt, loose, strain);
    groups.forEach(({ at, turn, squash }, n) => {
      this.#put(lot, ROW.group + n * 2, at.x, at.y, at.z, squash);
      this.#put(lot, ROW.group + n * 2 + 1, turn.x, turn.y, turn.z, turn.w);
    });
  }

  readonly read = (lot: F1, row: F1 | number): F4 =>
    f4(textureLoad(this.#texture, ivec2(int(lot), int(row as F1))));

  head(lot: F1): F4 {
    return this.read(lot, ROW.head);
  }

  center(lot: F1): F4 {
    return this.read(lot, ROW.center);
  }

  grid(lot: F1): F4 {
    return this.read(lot, ROW.grid);
  }

  veiled(lot: F1): F4 {
    return this.read(lot, ROW.veil);
  }

  hole(lot: F1, n: F1): F4 {
    return this.read(lot, f1(n.add(ROW.holes)));
  }

  posed(lot: F1, home: F3, upper: F1, turn: F4): Posed {
    const head = f4(this.head(lot).toVar());
    const center = f4(this.read(lot, ROW.center).toVar());
    const row = f1(upper.mul(2).add(ROW.group).toVar());
    const at = f4(this.read(lot, row).toVar());
    const way = f4(this.read(lot, f1(row.add(1))).toVar());
    const own = home.sub(vec3(center.x, 0, center.y)).mul(vec3(1, at.w, 1));
    const fell = f3(at.xyz.add(spun(way, f3(own))));
    const [a, b] = [way, turn];
    const both = vec4(
      a.xyz
        .mul(b.w)
        .add(b.xyz.mul(a.w))
        .add(a.yzx.mul(b.zxy).sub(a.zxy.mul(b.yzx))),
      a.w.mul(b.w).sub(a.xyz.dot(b.xyz)),
    );
    const loose = head.z.greaterThan(0.5);
    return {
      at: f3(select(loose, fell, home)),
      turn: f4(select(loose, both, turn)),
    };
  }
}

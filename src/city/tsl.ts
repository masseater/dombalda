import {
  abs,
  clamp,
  cross,
  dFdx,
  dFdy,
  float,
  floor,
  fract,
  hash,
  max,
  min,
  texture,
  uint,
  vec2,
  vec4,
} from "three/tsl";
import type { Node } from "three/webgpu";
import { f1, f2, f3, f4, grainTexture } from "#/render/index.ts";
import type { F1, F2, F3, F4 } from "#/render/index.ts";

export type Num = F1 | number;
export type B1 = Node<"bool">;

export const num = (n: Num): F1 => (typeof n === "number" ? f1(float(n)) : n);

export const spun = (q: F4, v: F3): F3 => {
  const lean = cross(q.xyz, v).add(v.mul(q.w));
  return f3(v.add(cross(q.xyz, lean).mul(2)));
};

export const unspun = (q: F4, v: F3): F3 => spun(f4(vec4(q.xyz.negate(), q.w)), v);

export const cover = (at: F1, low: Num, high: Num, wide: F1): F1 => {
  const half = wide.mul(0.5);
  return f1(
    clamp(
      min(at.add(half), high)
        .sub(max(at.sub(half), low))
        .div(wide),
      0,
      1,
    ),
  );
};

export const lines = (at: F1, every: Num, thick: Num, wide: F1): F1 => {
  const off = abs(fract(at.div(every).add(0.5)).sub(0.5)).mul(every);
  const seen = num(thick).add(wide).mul(0.5).sub(off).div(wide);
  return f1(clamp(seen, 0, min(1, num(thick).div(wide))));
};

export const dice1 = (a: Num, b: Num = 0, c: Num = 0): F1 =>
  f1(
    hash(
      uint(
        abs(num(a))
          .mul(7)
          .add(abs(num(b)).mul(1931))
          .add(abs(num(c)).mul(377))
          .add(3),
      ),
    ),
  );

export const cellOf = (at: F2, size: Num): F1 => {
  const cell = floor(at.div(size));
  return f1(cell.x.add(cell.y.mul(173)).add(4000));
};

export interface Grain {
  read: (at: F2, scale: readonly [number, number], shift?: Num) => F4;
}

export function grainOn(at: F2): Grain {
  const [gx, gy] = [f2(dFdx(at)).toVar(), f2(dFdy(at)).toVar()];
  return {
    read(where, [sx, sy], shift = 0) {
      const k = vec2(sx, sy);
      const seen = texture(grainTexture(), where.mul(k).add(shift)) as unknown as {
        grad(a: unknown, b: unknown): unknown;
      };
      return f4(seen.grad(gx.mul(k), gy.mul(k)));
    },
  };
}

export const flatGrain = (at: F2, level = 0): F4 =>
  f4((texture(grainTexture(), at) as unknown as { level(n: number): unknown }).level(level));

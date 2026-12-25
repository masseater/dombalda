import { TAU } from "#/math.ts";
import { joined, sheet, skin, tube } from "#/mold/index.ts";
import type { Cast, Coat, Point } from "#/mold/index.ts";

const INK = [0.03, 0.022, 0.018] as const;

const cloth = (edge = 0, loose = 0): Coat => ({
  raw: INK,
  done: INK,
  shine: 0.12,
  dyed: edge > 0.8 ? 0.42 : 1,
  loose,
});

export interface Tails {
  out?: number;
  fall?: number;
  long?: number;
}

export interface Knot extends Tails {
  at: number;
  radius: (angle: number) => number;
  high?: number;
  around?: number;
}

export function girdle(path: (angle: number, v: number) => Point, around = 48): Cast {
  return skin({
    across: around,
    along: 10,
    loop: true,
    shape: (u, v) => path(-u * TAU, v),
    coat: (_, v) => cloth(Math.abs(v - 0.5) * 2),
  });
}

export function bow([x, y, z]: Point, back: number, tails: Tails): Cast {
  const { out = 0.75, fall = 0.8, long = 1.4 } = tails;
  const tail = (way: number, size: number) =>
    sheet(
      0.05,
      (u, v) => {
        const far = Math.sin(v * 1.5) * size * out;
        const wide = (u - 0.5) * (0.24 + v * 0.22);
        const face = back + way * 0.44;
        const wave = Math.sin(v * 5 + way * 3) * 0.1;
        return [
          x + Math.cos(face) * far - Math.sin(face) * wave,
          y + wide + 0.08 - v ** 1.5 * size * fall,
          z + Math.sin(face) * far + Math.cos(face) * wave,
        ];
      },
      (u, v) => cloth(Math.max(Math.abs(u - 0.5) * 2, v), v),
      6,
      12,
    );
  const knot = tube(
    (v) => [x + Math.cos(back) * 0.05, y + (v - 0.5) * 0.4, z],
    (v) => 0.07 + Math.sin(v * Math.PI) * 0.12,
    () => cloth(),
    8,
    6,
  );
  return joined([knot, tail(1, long), tail(-1, long * 0.8)]);
}

export function headband({ at, radius, high = 0.46, around, ...tails }: Knot): Cast {
  const back = Math.PI;
  const far = radius(back) + 0.13;
  return joined([
    girdle((angle, v) => {
      const r = radius(angle) + Math.sin(v * Math.PI) ** 0.5 * 0.11 - 0.02;
      return [Math.cos(angle) * r, at + (v - 0.5) * high, Math.sin(angle) * r];
    }, around),
    bow([-far, at, 0], back, tails),
  ]);
}

export function squared(half: number, power = 7): (angle: number) => number {
  return (angle) =>
    half / (Math.abs(Math.cos(angle)) ** power + Math.abs(Math.sin(angle)) ** power) ** (1 / power);
}

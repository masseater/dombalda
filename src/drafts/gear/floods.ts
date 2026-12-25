import { joined } from "#/forge/index.ts";
import type { Kit, Piece } from "#/forge/index.ts";

export interface FloodPaints {
  shell: number;
  dark: number;
  light: number;
}

export function floodlight(k: Kit, size: number, tilt: number, paints: FloodPaints): Piece {
  const { shell, dark, light } = paints;
  const part = (x: number, y: number, z: number, paint: number) =>
    k.block(x * size, y * size, z * size, paint, 0, 0);
  const head = joined(
    part(0.46, 0.84, 1.1, dark),
    part(0.05, 0.7, 0.96, light).at(0.24 * size, 0, 0),
    k.fine && part(0.36, 0.05, 1.14, shell).at(0.38 * size, 0.44 * size, 0),
    ...(k.fine
      ? [-0.42, -0.14, 0.14, 0.42].map((z) =>
          part(0.2, 0.66, 0.05, shell).at(-0.32 * size, 0, z * size),
        )
      : []),
  ).turn(0, 0, tilt);
  const yoke = [-0.6, 0.6].map((z) => part(0.14, 0.8, 0.06, shell).at(0, -0.36 * size, z * size));
  return joined(head, ...(k.fine ? yoke : []));
}

export function floodBank(k: Kit, count: number, paints: FloodPaints, base: number): Piece {
  const [size, pitch] = [1.35, 1.95];
  const long = count * pitch;
  return joined(
    k.block(1.5, 0.5, long, base, 0.06, 0).at(0, 0.25, 0),
    ...Array.from({ length: k.fine ? count : 1 }, (_, n) => {
      const z = k.fine ? (n - (count - 1) / 2) * pitch : 0;
      return floodlight(k, k.fine ? size : size * 1.7, 56 + n * 9, paints).at(0, 1.42, z);
    }),
  );
}

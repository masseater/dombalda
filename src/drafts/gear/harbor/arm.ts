import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import { container, HIGH, WIDE } from "../container.ts";
import { dressed } from "./livery.ts";
import type { FirmName } from "./livery.ts";
import { disc, hoses, huesOf, sheaves, stock, strut, worklight } from "./steel.ts";

export function boom(k: Kit, long: number): Piece {
  const { steel, bare, rope, ink } = huesOf(k);
  const rail = (y: number, s: number): readonly [V3, V3] => [
    [0.6, y * 0.95, s * 0.98],
    [long - 0.5, y * 0.62, s * 0.7],
  ];
  const rails = [-1, 1].flatMap((s) =>
    [-1, 1].map((y) => strut(k, ...rail(y, s), 0.34, 0.4, steel)),
  );
  const steps = k.fine ? 5 : 2;
  const spot = (i: number, y: number, s: number): V3 => {
    const [a, b] = rail(y, s);
    return [0, 1, 2].map((q) => a[q]! + ((b[q]! - a[q]!) * i) / steps) as unknown as V3;
  };
  const lacing = Array.from({ length: steps }, (_, i) =>
    [-1, 1].flatMap((s) => [
      strut(k, spot(i, i % 2 ? 1 : -1, s), spot(i + 1, i % 2 ? -1 : 1, s), 0.18, 0.2, steel),
      k.fine && strut(k, spot(i, s, -1), spot(i, s, 1), 0.18, 0.2, steel),
    ]),
  ).flat();
  return joined(
    ...rails,
    ...lacing,
    disc(k, 1.5, 2.7, steel, 20),
    disc(k, 0.62, 3.2, bare, 12),
    disc(k, 0.98, 2.3, steel, 16).at(long, 0, 0),
    disc(k, 0.46, 2.9, bare, 12).at(long, 0, 0),
    k.fine && sheaves(k, 2, 0.8, 0.34, ink).at(long * 0.5, 0, 0),
    hoses(
      k,
      [-0.4, 0, 0.4].map((z) => [
        [0.6, 1.5, z],
        [long * 0.35, 1.3 + z * 0.2, z * 1.1],
        [long * 0.75, 0.95, z * 1.1],
        [long + 0.9, 1.05, z],
      ]),
      0.11,
      rope,
    ),
  );
}

export function forearm(k: Kit, long: number): Piece {
  const { steel, ink, bare, rope } = huesOf(k);
  const fork: P2[] = [
    [-0.8, -0.55],
    [0.1, -1],
    [1.9, -0.95],
    [1.9, 0.95],
    [0.1, 1],
    [-0.8, 0.55],
  ];
  const cuff: P2[] = [
    [0, 0],
    [0.78, 0],
    [0.78, 0.5],
    [1.2, 0.62],
    [1.2, 1],
    [0, 1],
  ];
  return joined(
    k.lattice([1.5, 0, 0], [long - 0.8, 0, 0], 1.5, 1.5, steel, {
      bays: 5,
      chord: 0.36,
      brace: 0.2,
      style: "zigzag",
    }),
    ...[-1, 1].map((s) =>
      k.prism(fork, 0.26, steel, { bevel: 0.05, wear: 0.14 }).at(0, 0, s * 1.38),
    ),
    disc(k, 0.5, 3.3, bare, 12),
    k
      .turn(cuff, steel, { sides: 16 })
      .turn(0, 0, -90)
      .at(long - 1.15, 0, 0),
    ...(k.fine ? [2.4, 5.6, 8.8] : []).map((x) => stock(k, 0.3, 0.34, 5.4, ink).at(x, 0, 0.1)),
    worklight(k, [long - 1, 0, 0.9], [long - 0.6, 0.1, 3.4], [3, 0, 2.4], 1.1),
    worklight(k, [long - 1, 0.9, 0], [long - 0.6, 3.3, 0.2], [3, 2.4, 0.2], 1.1),
    worklight(k, [long - 1, -0.9, 0], [long - 0.5, -3.4, 0.2], [2.4, -2.3, 0.1], 1.2),
    worklight(k, [long - 1, 0.7, 0.6], [long - 0.7, 1.7, 1], [long + 4, 1.2, 0.8], 0.9),
    worklight(k, [long - 1, -0.7, 0.4], [long - 0.7, -1.8, 0.6], [long + 4, -1.4, 0.4], 0.9),
    hoses(
      k,
      [-0.4, 0.05, 0.45].map((z) => [
        [-0.6, 1.1, z],
        [1.2, 1.3, z],
        [2.6, 0.5, z],
        [long * 0.6, 0.3, z],
        [long - 0.6, 0.9, z],
      ]),
      0.12,
      rope,
    ),
  );
}

export interface Sleeve {
  firm: FirmName;
  serial: number;
  long: number;
  front: number;
  out: number;
  slip: number;
  lean?: number;
}

const CUFF = 1.15;
const OVER = 180;

export function sleeve(k: Kit, long: number, spec: Sleeve): Piece {
  const { firm, serial, long: size, front, out, slip, lean = 0 } = spec;
  const { ink } = huesOf(k);
  const box = container(k, { long: size, ...dressed(k, firm, size, serial) });
  const band = (x: number) =>
    joined(
      ...[-1, 1].flatMap((s) => [
        stock(k, 0.22, HIGH + 0.12, 0.05, ink, 0.2).at(x, 0, s * (WIDE / 2 + 0.03)),
        stock(k, 0.22, 0.05, WIDE + 0.12, ink, 0.2).at(x, s * (HIGH / 2 + 0.03), 0),
      ]),
    );
  return joined(box, k.fine && band(size * -0.3), k.fine && band(size * 0.3))
    .turn(front < 0 ? OVER : 0, 0, 0)
    .turn(0, 0, lean)
    .at(long - CUFF - slip - size / 2, front, out);
}

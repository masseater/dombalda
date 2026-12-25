import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import { railPaints } from "./rail-paints.ts";

const RAIL: readonly P2[] = [
  [-0.25, 0],
  [0.25, 0],
  [0.25, 0.06],
  [0.05, 0.14],
  [0.05, 0.4],
  [0.12, 0.45],
  [0.12, 0.58],
  [-0.12, 0.58],
  [-0.12, 0.45],
  [-0.05, 0.4],
  [-0.05, 0.14],
  [-0.25, 0.06],
];
const ROUGH: readonly P2[] = [
  [-0.2, 0],
  [0.2, 0],
  [0.12, 0.58],
  [-0.12, 0.58],
];

export function talon(k: Kit, path: readonly P2[], size: number, paint: number): Piece {
  const shape = k.fine ? RAIL : ROUGH;
  const rings = path.map(([x, y], n) => {
    const [ax, ay] = path[Math.max(0, n - 1)]!;
    const [bx, by] = path[Math.min(path.length - 1, n + 1)]!;
    const long = Math.hypot(bx - ax, by - ay) || 1;
    const [nx, ny] = [-(by - ay) / long, (bx - ax) / long];
    const own = size * (n === path.length - 1 ? 0.12 : 1 - 0.32 * (n / path.length) ** 2);
    return shape.map(([z, v]): V3 => [x + nx * v * own, y + ny * v * own, z * own]);
  });
  return k.loft(rings, paint, { smooth: 12 });
}

export function strut(k: Kit, long: number, wide: number): Piece {
  const p = railPaints(k);
  const pin = (x: number, radius: number) =>
    joined(
      k
        .turn(
          [
            [0, -0.42],
            [radius, -0.42],
            [radius, 0.42],
            [0, 0.42],
          ],
          p.frame,
          { sides: 14 },
        )
        .turn(90, 0, 0)
        .at(x, 0, 0),
      k.fine &&
        k
          .turn(
            [
              [radius * 0.5, -0.5],
              [radius * 0.5, 0.5],
              [0, 0.5],
            ],
            p.tread,
            { sides: 10 },
          )
          .turn(90, 0, 0)
          .at(x, 0, 0),
    );
  const beam = (y: number, paint: number) =>
    k.block(long - 0.3, 0.3, 0.5, paint, 0.05).at(long / 2, y, 0);
  return joined(
    pin(0, wide * 0.95),
    pin(long, wide * 0.8),
    beam(wide * 0.62, p.first),
    beam(-wide * 0.62, p.first),
    k.fine && k.rod([0.4, -0.05, 0.1], [long * 0.55, 0.08, 0.1], 0.15, p.frame, 8),
    k.fine && k.rod([long * 0.5, 0.08, 0.1], [long - 0.35, 0.02, 0.1], 0.08, p.tread, 8),
    k.fine && k.block(0.14, wide * 1.3, 0.34, p.frame, 0.02).at(long * 0.62, 0, -0.06),
  );
}

export function paw(k: Kit): Piece {
  const p = railPaints(k);
  if (!k.fine)
    return joined(
      k.block(2.2, 0.9, 2.5, p.frame, 0, 0).at(0.6, 0, 0),
      k.block(1.6, 1.6, 1.7, p.tread, 0, 0).at(1.2, 0, 0),
    );
  const wheel: readonly P2[] = [
    [0, -0.16],
    [0.5, -0.16],
    [0.82, -0.12],
    [0.9, -0.12],
    [0.9, -0.04],
    [0.78, 0],
    [0.75, 0.16],
    [0.3, 0.12],
    [0, 0.12],
  ];
  const side = k.prism(
    [
      [-0.5, -0.34],
      [0.5, -0.5],
      [1.5, -0.34],
      [1.7, 0.1],
      [1.1, 0.42],
      [-0.2, 0.46],
      [-0.62, 0.16],
    ],
    0.3,
    p.frame,
    { bevel: 0.05, wear: 0.08, smooth: 20 },
  );
  return joined(
    side.copy().at(0, 0, 1.15),
    side.copy().at(0, 0, -1.15),
    k.block(0.8, 0.62, 2.2, p.iron, 0.06).at(0.1, 0, 0),
    k.rod([1.2, 0, -1.7], [1.2, 0, 1.7], 0.2, p.iron, 10),
    ...[-0.62, 0.62].map((z) => k.turn(wheel, p.tread, { sides: 18 }).turn(90, 0, 0).at(1.2, 0, z)),
    k.fine && k.block(0.7, 0.3, 0.5, p.second, 0.04).at(0.2, 0.52, 1.15),
    k.fine && k.block(0.7, 0.3, 0.5, p.second, 0.04).at(0.2, 0.52, -1.15),
    talon(
      k,
      [
        [-0.2, -0.3],
        [-1.0, -0.85],
        [-1.25, -1.7],
        [-0.75, -2.5],
      ],
      0.95,
      p.torn,
    ).at(0, 0, 0),
  );
}

export function claws(k: Kit): Piece {
  const p = railPaints(k);
  const path: readonly P2[] = [
    [-0.2, -0.05],
    [0.9, 0.45],
    [2.0, 0.35],
    [2.8, -0.45],
    [3.1, -1.7],
  ];
  return joined(
    talon(k, path, 1, p.torn),
    talon(k, path, 0.92, p.torn).turn(0, -15, 0).at(-0.05, 0, 1.12),
    talon(k, path, 0.92, p.torn).turn(0, 15, 0).at(-0.05, 0, -1.12),
  );
}

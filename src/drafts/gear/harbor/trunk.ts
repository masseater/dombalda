import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import { hazard, told } from "./livery.ts";
import {
  bend,
  disc,
  flood,
  hoses,
  huesOf,
  ladder,
  louver,
  railing,
  sheaves,
  stock,
  strut,
  worklight,
} from "./steel.ts";

const RISE = 42;
const BASE: V3 = [-7.4, 11.4, 0];
const spine = (piece: Piece) => piece.turn(0, 0, RISE).at(...BASE);

function house(k: Kit): Piece {
  const { ink, warm, steel, deep } = huesOf(k);
  const [x, y, z] = [7, 3.4, 5.8];
  const wall = (s: number) =>
    joined(
      k.corrugated(x, y, deep, 0.9, 0.08, 0.5),
      ...[-2, -0.4].map((at) => louver(k, 1.3, 1.4, ink).at(at, 0.4, 0.08)),
      ...[1.2, 2.3].map((at) => stock(k, 0.8, 0.8, 0.06, warm, 0).at(at, 0.7, 0.04)),
      ...[-1, 1].map((e) => stock(k, x, 0.24, 0.2, steel).at(0, e * 1.6, 0.08)),
    )
      .at(0, 0, z / 2)
      .turn(0, s > 0 ? 0 : 180, 0);
  if (!k.fine) return stock(k, x, y, z, deep);
  return joined(stock(k, x - 0.1, y, z - 0.2, ink, 0), wall(1), wall(-1));
}

function rib(k: Kit, x: number, half: number, deep: number): Piece {
  const { steel } = huesOf(k);
  const path: V3[] = [
    [x, 0.2, half - 0.5],
    [x, -1, half],
    [x, -deep * 0.62, half + 0.1],
    [x, -deep, half * 0.6],
  ];
  const run = (line: V3[]) =>
    line.slice(1).map((spot, i) => strut(k, line[i]!, spot, 0.42, 0.56, steel));
  const mirrored = path.map(([a, b, c]): V3 => [a, b, -c]);
  return joined(
    ...run(path),
    ...run(mirrored),
    strut(k, path.at(-1)!, mirrored.at(-1)!, 0.42, 0.56, steel),
  );
}

function guts(k: Kit): Piece | null {
  if (!k.fine) return null;
  const { bare, rope, steel, ink, tide } = huesOf(k);
  const copper = k.paint({ color: 0xa5632f, rough: 0.4, metal: 0.8 });
  const flask: P2[] = [
    [0, -1.35],
    [0.24, -1.28],
    [0.33, -1.02],
    [0.33, 1.02],
    [0.24, 1.28],
    [0, 1.35],
  ];
  const pots = [-1.32, -0.66, 0, 0.66, 1.32].map((z, i) =>
    k
      .turn(flask, i % 2 ? steel : bare, { sides: 10 })
      .turn(0, 0, 90)
      .at(9.9, 0.1 + (i % 2) * 0.1, z),
  );
  const heads = [-0.8, 0, 0.8].flatMap((x) =>
    [-1, 1].map((s) =>
      stock(k, 0.6, 0.5, 0.62, bare)
        .turn(s * 28, 0, 0)
        .at(6.15 + x, 0.42, s * 0.62),
    ),
  );
  const manifold = [-1, 1].flatMap((s) =>
    [-0.8, 0, 0.8].map((x): V3[] => [
      [6.15 + x, 0.36, s * 0.86],
      [6.2 + x, 0.3, s * 1.42],
      [5.6 + x, 0.02, s * 1.6],
      [4.6, -0.3, s * 1.62],
    ]),
  );
  return joined(
    ...pots,
    ...[9.1, 10.7].map((x) => stock(k, 0.2, 0.24, 3.4, ink).at(x, 0.5, 0)),
    k.block(2.6, 1, 1.9, tide, 0.1, 0.16).at(6.15, -0.2, 0),
    ...heads,
    hoses(k, manifold, 0.13, copper),
    disc(k, 0.62, 0.3, steel, 14).turn(0, 90, 0).at(7.6, 0.05, 0),
    hoses(
      k,
      [-1.1, -0.4, 0.5, 1.2].map((z, i) => [
        [8.7, 0.1, z],
        [7.9, 0.75 + (i % 2) * 0.2, z * 1.1],
        [5.2, 0.8 + (i % 2) * 0.15, z * 1.3],
        [2.6, 0.7, z * 1.2],
        [1.2, 0.2, z],
      ]),
      0.14,
      rope,
    ),
    worklight(k, [8, 0.5, 1.6], [7.9, 1.5, 1.2], [5.6, 0, -0.4], 0.8),
    worklight(k, [8, 0.5, -1.6], [8.1, 1.5, -1.2], [10.4, 0, 0.4], 0.8),
  );
}

function portal(k: Kit): Piece {
  const { steel, ink } = huesOf(k);
  return joined(
    k.block(1.5, 1.7, 8.4, steel, 0.1, 0.2).at(2.2, 19.4, 0),
    k.block(1.1, 1.2, 7.8, steel, 0.1, 0.2).at(3.4, 14.4, 0),
    ...[-1, 1].flatMap((s) => [
      k.bar([3.3, 14.2, s * 3.5], [2.6, 19.4, s * 3.9], 0.8, 0.9, steel),
      strut(k, [3.6, 14.6, s * 3.2], [3.2, 19, -s * 0.4], 0.34, 0.34, steel),
    ]),
    k.block(1.2, 4.4, 6.2, ink, 0.1, 0).at(2.4, 16.8, 0),
  );
}

function deck(k: Kit): Piece {
  const { steel, ink, rope, bare, tide } = huesOf(k);
  return joined(
    stock(k, 7, 0.16, 5, steel, 0.2).at(-0.4, 20.6, 0),
    disc(k, 1.05, 3.2, rope, 18).at(0.4, 21.7, 0),
    ...(k.fine ? [-1.6, 0.2, 1.6] : [0]).map((z) => disc(k, 1.36, 0.2, steel, 18).at(0.4, 21.7, z)),
    k.fine && k.rod([-1.6, 21.3, 0.2], [-1.6, 21.3, 2], 0.55, bare, 12),
    k.block(1.6, 0.9, 1.3, ink, 0.08, 0).at(-3, 21.1, -1),
    k.block(1.2, 1.1, 1.2, tide, 0.08, 0.14).at(-2.8, 21.2, 1.1),
    hoses(
      k,
      [-1.6, -0.6, 0.6, 1.6].map((z, i) => [
        [-3.4, 20.8, z * 0.5],
        [-1.4, 20.9 + (i % 2) * 0.2, z * 1.3],
        [1.4, 20.8, z * 1.5],
        [3.6, 20, z * 1.1],
      ]),
      0.2,
      rope,
    ),
  );
}

export function torso(k: Kit): Piece {
  const { steel, bare, rope } = huesOf(k);
  const girder = (z: number) => k.block(13.6, 1.5, 0.9, steel, 0.08, 0.2).at(6.9, 0, z);
  const flank = (s: number) =>
    joined(
      stock(k, 6.4, 0.08, 0.95, steel).at(7, -2.2, s * 3.6),
      railing(
        k,
        [
          [3.8, -2.15, s * 4.05],
          [10.2, -2.15, s * 4.05],
        ],
        bare,
      ),
      hoses(
        k,
        [0, 0.42, 0.84].map((y) => [
          [0.4, -1.4 - y, s * 2.8],
          [2, -1 - y, s * 3.5],
          [9, -0.7 - y, s * 3.6],
          [12, -0.3 - y, s * 3.4],
        ]),
        0.17,
        s > 0 ? bare : rope,
      ),
    );
  return joined(
    spine(
      joined(
        girder(1.7),
        girder(-1.7),
        ...[0.6, 4.3, 8, 11.8].map((x) => stock(k, 0.6, 0.9, 3, steel).at(x, 0, 0)),
        ...(k.fine ? [2.6, 6, 9.4] : []).map((x, i) => rib(k, x, 3 + i * 0.4, 4.2 + i * 0.5)),
        house(k).at(7.4, -2.6, 0),
        guts(k),
        k.fine && flank(1),
        k.fine && flank(-1),
      ),
    ),
    portal(k),
    deck(k),
    worklight(k, [-1, 20.8, 0], [-0.6, 23.4, 0], [4.8, 23, 0], 1.1),
    ...[-1, 1].flatMap((s) => [
      worklight(k, [-1.6, 20.7, s * 1.9], [-2.4, 22.9, s * 1.8], [-6.6, 17, s * 0.8], 1.3),
      worklight(k, [2.8, 20.2, s * 2], [1.6, 23.2, s * 2.3], [-4.6, 20.4, s * 4], 1.3),
      worklight(k, [-3.6, 14.4, s * 2.8], [-4.8, 14.8, s * 4.2], [-3, 9.8, s * 5], 1.15),
      worklight(k, [4, 19.6, s * 2.6], [5.4, 19.9, s * 2.9], [6.2, 15, s * 3.2], 1.1),
    ]),
  );
}

export function rump(k: Kit): Piece {
  const { first, deep, steel, ink, rope, bare, lamp } = huesOf(k);
  const plate = told(3.2, 1.05, [
    { rect: [0, 0, 3.2, 1.05], fill: "#e6e2d6" },
    { rect: [0.07, 0.07, 3.06, 0.05], fill: "#17181a" },
    { rect: [0.07, 0.93, 3.06, 0.05], fill: "#17181a" },
    { text: "構内専用", at: [1.18, 0.54], size: 0.52, fill: "#17181a", weight: 900 },
    { text: "01", at: [2.68, 0.55], size: 0.72, fill: "#17181a", letters: "latin", weight: 900 },
  ]);
  const stack = (z: number, high: number) =>
    joined(
      k.tube(bend([-7.2, 12.4, z], [-8.7, 12.5, z], [-8.8, high, z]), 0.27, rope, { sides: 10 }),
      k
        .turn(
          [
            [0.42, -0.3],
            [0.42, 0.1],
            [0.3, 0.1],
          ],
          steel,
          { sides: 10 },
        )
        .at(-8.8, high - 0.6, z),
    );
  return joined(
    k.block(5, 3.3, 5, deep, 0.16, 0.26).at(-5.7, 9.3, 0),
    k.block(1.1, 2.1, 7.6, first, 0.16, 0.24).at(-7.8, 8.9, 0),
    k.block(0.5, 0.7, 7, steel, 0.08, 0.16).at(-8.1, 7.6, 0),
    k.plate(plate).turn(0, -90, 0).at(-8.38, 9, 0),
    ...[-1, 1].map((s) =>
      flood(k, 0.62, ink, lamp)
        .turn(0, 180, 0)
        .at(-8.45, 9, s * 2.7),
    ),
    ...[-1, 1].flatMap((s) => [
      worklight(k, [-8.3, 9.9, s * 1.9], [-10.5, 10.1, s * 2.1], [-9.1, 15.4, s * 1.7], 1.15),
      worklight(k, [-8.2, 8, s * 3.3], [-9.2, 7.7, s * 3.5], [-6.2, 2.6, s * 4.4], 1.2),
      worklight(k, [-8.2, 10, s * 3], [-9.4, 10.5, s * 3.1], [-8, 8.2, s * 2.2], 0.7),
    ]),
    k.block(3, 2, 4, ink, 0.1, 0.2).at(-6.6, 11.6, 0),
    louver(k, 3.2, 1.3, steel).turn(0, -90, 0).at(-8.14, 11.6, 0),
    ...[-1, 1].flatMap((s) => [
      disc(k, 1.75, 0.9, steel, 18).at(-5, 9.6, s * 2.4),
      stack(s * 2.3, s > 0 ? 14.4 : 13.9),
    ]),
    hoses(
      k,
      [-1.2, -0.6, 0.7, 1.3].map((z) => [
        [-4.4, 11.4, z],
        [-3.4, 12.2, z * 1.2],
        [-2.2, 11.6, z * 1.3],
        [-1, 12.6, z * 1.2],
      ]),
      0.24,
      rope,
    ),
    k.fine && ladder(k, 2.8, bare)?.turn(0, 90, 0).at(-3.2, 8, 2.2),
  );
}

export function reel(k: Kit): Piece {
  const { bare, ink, rope, steel } = huesOf(k);
  const spokes = Array.from({ length: k.fine ? 8 : 4 }, (_, i) =>
    stock(k, 1.7, 0.2, 0.12, bare)
      .at(0.95, 0, 0)
      .turn(0, 0, i * (k.fine ? 45 : 90)),
  );
  const ring = (radius: number, wide: number, paint: number, high = 0.16) =>
    k
      .turn(
        [
          [radius - high, -wide / 2],
          [radius, -wide / 2],
          [radius, wide / 2],
          [radius - high, wide / 2],
          [radius - high, -wide / 2],
        ],
        paint,
        { sides: 22 },
      )
      .turn(90, 0, 0);
  return joined(
    disc(k, 0.5, 0.7, ink, 12),
    disc(k, 1.35, 0.34, rope, 20),
    ring(1.85, 0.44, steel),
    ...(k.fine ? [-0.24, 0.24] : [0]).flatMap((z) =>
      spokes.map((spoke) => spoke.copy().at(0, 0, z)),
    ),
    k.fine && disc(k, 0.26, 1, steel, 8),
  );
}

export function tailBoom(k: Kit): Piece {
  const { steel, ink } = huesOf(k);
  return joined(
    k
      .lattice([0, 0, 0], [3.6, 0, 0], 1.5, 1.1, steel, { bays: 3, chord: 0.24, brace: 0.14 })
      .turn(0, 180, 0),
    stock(k, 0.4, 0.7, 1.9, steel).at(-3.6, 0, 0),
    sheaves(k, 2, 0.6, 0.4, ink).at(-3.5, 0.1, 0),
  );
}

export function hookBlock(k: Kit, drop: number): Piece {
  const { rope, chalk, steel } = huesOf(k);
  const claw: V3[] = [
    [0, -0.1, 0],
    [0, -0.9, 0],
    [0.4, -1.3, 0],
    [0.3, -1.9, 0],
    [-0.25, -2, 0],
    [-0.6, -1.6, 0],
  ];
  const cheek: P2[] = [
    [-0.5, 0.7],
    [0.5, 0.7],
    [0.72, 0],
    [0.4, -0.75],
    [-0.4, -0.75],
    [-0.72, 0],
  ];
  return joined(
    ...[-0.34, 0.34].map((x) => k.rod([x, 0, 0], [x, -drop, 0], 0.06, rope, 5)),
    joined(
      ...[-1, 1].map((s) =>
        k.prism(cheek, 0.14, chalk, { bevel: 0.03, wear: 0 }).at(0, 0, s * 0.36),
      ),
      k.fine && k.plate(hazard(0.9, 0.5)).at(0, -0.1, 0.45),
      sheaves(k, 1, 0.55, 0.4, steel),
      k.tube(
        claw.map(([x, y, z]): V3 => [x, y - 0.6, z]),
        (s) => 0.24 - s * 0.13,
        steel,
        { sides: 8 },
      ),
    ).at(0, -drop, 0),
  );
}

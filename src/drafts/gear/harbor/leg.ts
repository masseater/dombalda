import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece } from "#/forge/index.ts";
import { hazard, told } from "./livery.ts";
import { barrel, disc, hoses, huesOf, piston, stock, strut } from "./steel.ts";

const TYRE: readonly P2[] = [
  [0.6, -0.42],
  [0.98, -0.54],
  [1.2, -0.34],
  [1.2, 0.34],
  [0.98, 0.54],
  [0.6, 0.42],
];
const TRACK = 1.22;

export const AXLES = [-1.3, 1.25, 3.8] as const;
export const AXLE_HIGH = -1.7;

export function axle(k: Kit): Piece {
  const { rubber, gold, ink, steel } = huesOf(k);
  if (!k.fine)
    return joined(...[-1, 1].map((s) => disc(k, 1.2, 1.08, rubber, 16).at(0, 0, s * TRACK)));
  const rim: P2[] = [
    [0, 0.14],
    [0.4, 0.16],
    [0.64, 0.38],
  ];
  const wheel = (s: number) =>
    joined(
      k.turn(TYRE, rubber, { sides: 16 }).turn(90, 0, 0),
      k.turn(rim, gold, { sides: 10 }).turn(s > 0 ? 90 : -90, 0, 0),
      ...[0, 90].map((a) =>
        stock(k, 0.9, 0.15, 0.1, ink)
          .turn(0, 0, a)
          .at(0, 0, s * 0.22),
      ),
    ).at(0, 0, s * TRACK);
  return joined(wheel(1), wheel(-1), k.rod([0, 0, -0.8], [0, 0, 0.8], 0.26, steel, 6));
}

export function thigh(k: Kit, long: number): Piece {
  const { first, deep, ink, steel, gold, rope, ballast } = huesOf(k);
  const web: P2[] = [
    [-1.7, -1.3],
    [0.2, -2.5],
    [long * 0.6, -2.25],
    [long + 0.8, -1],
    [long + 1, 0.4],
    [long + 0.2, 1.4],
    [1.2, 2.2],
    [-1.4, 1.7],
  ];
  return joined(
    k.prism(web, 2.3, first, { bevel: 0.12, wear: 0.24 }),
    ...[-1, 1].map((s) =>
      k
        .prism(
          web.map(([x, y]): P2 => [x * 0.97, y * 1.05]),
          0.16,
          deep,
          { bevel: 0, wear: 0 },
        )
        .at(0, 0, s * 1.3),
    ),
    disc(k, 1.62, 3.5, steel, 18),
    disc(k, 0.92, 3.9, gold, 12),
    ...(k.fine ? [0, 1, 2] : []).map((i) =>
      stock(k, 0.62, 2.7 - i * 0.24, 0.5, ballast, 0.6)
        .turn(0, 0, -6)
        .at(2.45 + i * 0.7, -0.5, 1.62),
    ),
    !k.fine && stock(k, 2, 2.4, 0.5, ballast).at(3.1, -0.5, 1.6),
    k.fine && stock(k, 2.2, 0.16, 0.16, ink).turn(0, 0, -6).at(3.15, 0.1, 1.9),
    hoses(
      k,
      [-0.6, 0, 0.6].map((z) => [
        [-1, 2, z],
        [1.2, 2.5, z],
        [3.2, 2.1, z],
        [long + 0.6, 1.5, z],
      ]),
      0.14,
      rope,
    ),
    k.fine &&
      k
        .plate(
          told(1.7, 0.9, [
            { rect: [0, 0, 1.7, 0.9], fill: "#e3a51c" },
            { text: "はさまれ注意", at: [0.85, 0.3], size: 0.25, fill: "#17181a", weight: 900 },
            { path: "M.85 .44L1.1 .82H.6z", line: "#17181a", width: 0.05 },
          ]),
        )
        .turn(0, 180, 0)
        .at(long * 0.5, 0, -1.4),
  );
}

export function shin(k: Kit, long: number): Piece {
  const { first, deep, bone, steel, ink, gold } = huesOf(k);
  const plate: P2[] = [
    [0.1, 1.2],
    [-0.5, 0.1],
    [0.5, -1.5],
    [1.7, -2.15],
    [3, -2],
    [long - 1.2, -1.35],
    [long - 0.1, -1.5],
    [long - 0.1, 1.75],
    [long - 1.4, 1.5],
  ];
  const calf: P2[] = [
    [0, 0],
    [0.4, 0.08],
    [0.58, 0.42],
    [0.58, 2.5],
    [0.42, 2.86],
    [0, 2.92],
  ];
  return joined(
    disc(k, 1.4, 3.2, steel, 18),
    disc(k, 0.8, 3.6, ink, 12),
    ...[-1, 1].map((s) =>
      k.prism(plate, 0.42, first, { bevel: 0.08, wear: 0.2 }).at(0, 0, s * 1.12),
    ),
    k.block(long - 1.5, 1.9, 1.9, deep, 0.06, 0).at(long / 2 + 0.3, 0.2, 0),
    k.block(0.7, 3.6, 3, first, 0.08, 0.16).at(long - 0.4, 0.1, 0),
    ...[-0.62, 0.62].map((z) =>
      k.turn(calf, bone, { sides: 12, smooth: 50 }).turn(0, 0, -90).at(0.75, -1.9, z),
    ),
    ...[1.5, 2.9].map((x) => stock(k, 0.26, 0.7, 2.7, ink).at(x, -1.9, 0)),
    barrel(k, 2.9, 0.4, gold).at(0.3, 0.15, 1.62),
    piston(k, 2.6, 0.24)
      .turn(0, 0, 180)
      .at(long - 0.5, 0.2, 1.62),
  );
}

export function foot(k: Kit): Piece {
  const { first, deep, steel, ink, gold, bare } = huesOf(k);
  const beam: P2[] = [
    [-2.6, -1.1],
    [5.1, -1.1],
    [5.1, -0.5],
    [2.3, 0.1],
    [1.2, 0.6],
    [-1.2, 0.6],
    [-2, 0],
    [-2.6, -0.4],
  ];
  const fender: P2[] = [
    [-3.1, -1.35],
    [-2.5, -0.28],
    [-1.9, -0.12],
    [4.6, -0.12],
    [5.1, -0.3],
    [5.7, -1.3],
    [5.56, -1.36],
    [5, -0.42],
    [4.55, -0.28],
    [-1.85, -0.28],
    [-2.4, -0.42],
    [-2.96, -1.42],
  ];
  const guard = (x: number) =>
    joined(
      stock(k, 0.16, 0.74, 3.9, gold).at(x, -1.75, 0),
      k.fine &&
        k
          .plate(hazard(3.8, 0.64))
          .turn(0, x > 0 ? 90 : -90, 0)
          .at(x + Math.sign(x) * 0.09, -1.75, 0),
      ...[-0.8, 0.8].map((z) =>
        strut(k, [x, -1.6, z], [x - Math.sign(x) * 0.7, -0.9, z], 0.24, 0.24, gold),
      ),
    );
  return joined(
    k.prism(beam, 1.7, deep, { bevel: 0.1, wear: 0.2 }),
    ...[-1, 1].map((s) =>
      k.fine
        ? k.prism(fender, 1.3, first, { bevel: 0.02, wear: 0 }).at(0, 0, s * TRACK)
        : stock(k, 7.4, 0.2, 1.3, first).at(1.3, -0.2, s * TRACK),
    ),
    disc(k, 1.1, 2.7, steel, 16),
    ...(k.fine ? AXLES : []).map((x) =>
      k
        .turn(
          [
            [0.62, -1.4],
            [0.62, -1],
            [0, -1],
          ],
          steel,
          { sides: 12 },
        )
        .at(x, 0, 0),
    ),
    ...(k.fine
      ? [-0.05, 2.5].map((x) =>
          joined(
            k.rod([x - 0.45, 0.1, 1.2], [x + 0.6, 0.1, 1.2], 0.27, bare, 10),
            stock(k, 0.3, 0.34, 0.5, ink).at(x, 0.05, 1.2),
          ),
        )
      : []),
    guard(5.9),
    guard(-3.2),
    k.fine &&
      k
        .plate(
          told(1.7, 0.42, [
            { text: "空気圧 1000 kPa", at: [0.85, 0.21], size: 0.2, fill: "#23282b", weight: 900 },
          ]),
        )
        .at(1.3, -0.7, 0.88),
  );
}

import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece } from "#/forge/index.ts";
import { hazard, told } from "./livery.ts";
import { barrel, disc, hoses, huesOf, piston, stock, strut } from "./steel.ts";

const TYRE: readonly P2[] = [
  [0.52, -0.34],
  [0.86, -0.43],
  [1.06, -0.26],
  [1.06, 0.26],
  [0.86, 0.43],
  [0.52, 0.34],
];

export const AXLES = [-0.9, 1.4, 3.7] as const;
export const AXLE_HIGH = -1.84;

export function axle(k: Kit): Piece {
  const { rubber, gold, ink, steel } = huesOf(k);
  if (!k.fine)
    return joined(...[-1, 1].map((s) => disc(k, 1.06, 0.86, rubber, 16).at(0, 0, s * 0.98)));
  const rim: P2[] = [
    [0, 0.12],
    [0.34, 0.14],
    [0.56, 0.3],
  ];
  const wheel = (s: number) =>
    joined(
      k.turn(TYRE, rubber, { sides: 16 }).turn(90, 0, 0),
      k.turn(rim, gold, { sides: 10 }).turn(s > 0 ? 90 : -90, 0, 0),
      ...[0, 90].map((a) =>
        stock(k, 0.78, 0.13, 0.1, ink)
          .turn(0, 0, a)
          .at(0, 0, s * 0.18),
      ),
    ).at(0, 0, s * 0.98);
  return joined(wheel(1), wheel(-1), k.rod([0, 0, -0.6], [0, 0, 0.6], 0.24, steel, 6));
}

export function thigh(k: Kit, long: number): Piece {
  const { first, deep, ink, steel, gold, rope } = huesOf(k);
  const web: P2[] = [
    [-1.4, -1.2],
    [0.4, -1.9],
    [long * 0.6, -1.7],
    [long + 0.7, -0.9],
    [long + 0.9, 0.3],
    [long + 0.2, 1.15],
    [1, 1.75],
    [-1.1, 1.4],
  ];
  return joined(
    k.prism(web, 1.7, first, { bevel: 0.1, wear: 0.2 }),
    ...[-1, 1].map((s) =>
      k
        .prism(
          web.map(([x, y]): P2 => [x * 0.98, y * 1.06]),
          0.14,
          deep,
          { bevel: 0, wear: 0 },
        )
        .at(0, 0, s * 0.98),
    ),
    disc(k, 1.45, 3, steel, 18),
    disc(k, 0.8, 3.4, gold, 12),
    k.fine &&
      k
        .plate(
          told(1.5, 0.9, [
            { rect: [0, 0, 1.5, 0.9], fill: "#e3a51c" },
            { text: "はさまれ注意", at: [0.75, 0.3], size: 0.22, fill: "#17181a", weight: 900 },
            { path: "M.75 .44L1 .82H.5z", line: "#17181a", width: 0.05 },
          ]),
        )
        .at(long * 0.52, -0.2, 1.08),
    hoses(
      k,
      [-0.5, 0, 0.5].map((z) => [
        [-0.8, 1.7, z],
        [1.2, 2.1, z],
        [3.2, 1.8, z],
        [long + 0.6, 1.3, z],
      ]),
      0.12,
      rope,
    ),
    k.fine && stock(k, 1.2, 0.8, 0.5, ink).at(1.6, 0.2, 1.24),
  );
}

export function shin(k: Kit, long: number): Piece {
  const { first, bone, steel, ink, gold } = huesOf(k);
  const leg = (from: number, to: number) =>
    k.bar([0.4, from, 0], [long - 0.3, to, 0], 1.5, 0.95, first);
  return joined(
    disc(k, 1.25, 2.5, steel, 18),
    disc(k, 0.72, 2.9, ink, 12),
    leg(0.42, 1.35),
    leg(-0.42, -1.05),
    ...[1.9, 3.3].map((x) => stock(k, 0.4, 1.6 + x * 0.22, 1.1, first).at(x, 0.1, 0)),
    k.block(0.5, 3.7, 2.2, first, 0.06, 0.14).at(long - 0.35, 0.15, 0),
    ...[-0.52, 0.52].map((z) =>
      k
        .turn(
          [
            [0, 0],
            [0.34, 0.06],
            [0.46, 0.34],
            [0.46, 2.3],
            [0.34, 2.58],
            [0, 2.64],
          ],
          bone,
          { sides: 12, smooth: 50 },
        )
        .turn(0, 0, -90)
        .at(0.9, -1.75, z),
    ),
    stock(k, 0.24, 0.5, 2.2, ink).at(1.6, -1.6, 0),
    stock(k, 0.24, 0.5, 2.2, ink).at(2.9, -1.6, 0),
    barrel(k, 2.9, 0.34, gold).at(0.3, 0.05, 0.98),
    piston(k, 2.6, 0.2)
      .turn(0, 0, 180)
      .at(long - 0.6, 0.1, 0.98),
  );
}

export function foot(k: Kit): Piece {
  const { deep, steel, ink, gold, bare } = huesOf(k);
  const beam: P2[] = [
    [-2.2, -1.18],
    [4.9, -1.18],
    [4.9, -0.62],
    [2.1, -0.1],
    [1, 0.34],
    [-1.1, 0.34],
    [-1.8, -0.2],
    [-2.2, -0.5],
  ];
  const guard = (x: number) =>
    joined(
      stock(k, 0.14, 0.7, 3.2, gold).at(x, -1.7, 0),
      k.fine &&
        k
          .plate(hazard(3.1, 0.6))
          .turn(0, x > 0 ? 90 : -90, 0)
          .at(x + Math.sign(x) * 0.08, -1.7, 0),
      strut(k, [x, -1.5, 0.6], [x - Math.sign(x) * 0.5, -0.9, 0.6], 0.2, 0.2, gold),
      strut(k, [x, -1.5, -0.6], [x - Math.sign(x) * 0.5, -0.9, -0.6], 0.2, 0.2, gold),
    );
  return joined(
    k.prism(beam, 1.5, deep, { bevel: 0.08, wear: 0.16 }),
    disc(k, 0.95, 2.1, steel, 16),
    ...AXLES.map((x) =>
      k
        .turn(
          [
            [0.62, -1.5],
            [0.62, -1.1],
            [0, -1.1],
          ],
          steel,
          { sides: 12 },
        )
        .at(x, 0, 0),
    ),
    ...(k.fine
      ? [0.25, 2.55].map((x) =>
          joined(
            k.rod([x - 0.45, -1.45, 0.9], [x + 0.5, -1.45, 0.9], 0.27, bare, 10),
            stock(k, 0.3, 0.34, 0.5, ink).at(x, -1.32, 0.9),
          ),
        )
      : []),
    guard(5.3),
    guard(-2.5),
    k.fine &&
      k
        .plate(
          told(1.7, 0.42, [
            { text: "空気圧 1000 kPa", at: [0.85, 0.21], size: 0.2, fill: "#23282b", weight: 900 },
          ]),
        )
        .at(1.3, -0.78, 0.78),
  );
}

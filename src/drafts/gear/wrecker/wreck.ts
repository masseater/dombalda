import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import { crawler, tornBelt } from "./crawler.ts";
import { tooth } from "./crusher.ts";
import { bucket, digger, ELBOW, forearm, WRIST } from "./mini.ts";
import type { Paints } from "./paints.ts";
import { between, boss, drum, girder, hbeam, ram, SIDES, striped } from "./parts.ts";
import { stack } from "./trunk.ts";
import { slab } from "./weights.ts";

const TEAR: readonly P2[] = [
  [0, -0.42],
  [0.7, -0.3],
  [1.35, 0.12],
  [0.75, 0.14],
  [0.9, 0.5],
  [0, 0.4],
];

const torn = (k: Kit, paint: number, rips: readonly (readonly [V3, number, number])[]) =>
  rips.map(([at, lean, grow]) =>
    k
      .prism(TEAR, 0.1, paint, { bevel: 0, wear: 0 })
      .grow(grow)
      .turn(0, 0, lean)
      .at(...at),
  );

function boom(k: Kit, p: Paints): Piece {
  const arm = girder(
    k,
    [
      { x: -3.0, y: -0.7, up: 0.6, down: 0.6, wide: 1.2 },
      { x: -1.3, y: 0.15, up: 0.78, down: 0.74, wide: 1.4 },
      { x: 0.6, y: 0.3, up: 0.76, down: 0.76, wide: 1.4 },
      { x: 1.95, y: -0.2, up: 0.62, down: 0.66, wide: 1.15 },
    ],
    p.body,
    { lip: 0.06 },
  );
  const { barrel, rod } = ram(k, p, { long: 3.5, bore: 0.32 });
  const [from, to]: [V3, V3] = [
    [-2.7, 0.55, 0.2],
    [0.75, 1.25, -0.1],
  ];
  const way: V3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  return joined(
    arm,
    boss(k, p, 0.8, 1.7, p.frame).at(-3.0, -0.7, 0),
    ...torn(k, p.body, [
      [[1.75, 0.5, 0.35], 24, 1],
      [[1.7, 0.1, -0.45], -14, 0.8],
      [[1.65, -0.5, 0.2], -38, 1.15],
    ]),
    between(barrel, [0, 0, 0], way).at(...from),
    between(rod, [0, 0, 0], way).at(...to),
    hbeam(k, 3.6, 0.42, 0.36, p.rust).turn(12, 38, 21).at(-0.4, -0.9, 0.3),
    k.fine && striped(k, 1.5, 0.36, 0.05, p.yellow).turn(0, 0, 8).at(-0.4, 0.25, 0.73),
  );
}

function weights(k: Kit, p: Paints): Piece {
  const settled = (piece: Piece) => {
    const { lo, hi } = piece.bounds();
    const [x = 0, y = 0, z = 0] = [0, 1, 2].map((i) => -(lo[i]! + hi[i]!) / 2);
    return piece.at(x, y, z).grow(0.86);
  };
  return joined(
    settled(slab(k, p, "slab2R"))
      .turn(2, 24, -3)
      .at(0.2, -0.45, -0.3),
    settled(slab(k, p, "slab4R"))
      .turn(-9, -28, 11)
      .at(-0.5, 0.78, 0.4),
    ...[-1.3, 1.1].map((z, i) =>
      k.rod([1.5 - i, -0.9, z], [2.0 - i * 1.9, 1.9 - i * 0.4, z * 1.3], 0.13, p.worn, 7),
    ),
  );
}

function jaw(k: Kit, p: Paints): Piece {
  const bone = girder(
    k,
    [
      { x: -2.5, y: -0.1, up: 0.72, down: 0.78, wide: 1.1, chop: 0.18 },
      { x: -0.4, y: -0.2, up: 0.62, down: 0.66, wide: 1.15, chop: 0.18 },
      { x: 1.9, y: -0.05, up: 0.52, down: 0.56, wide: 0.95, chop: 0.16 },
    ],
    p.body,
    { lip: 0.05 },
  );
  const chin = k.hull(
    [-0.62, 0.62].map((z): V3[] => [
      [1.7, 0.62, z],
      [2.6, 0.72, z * 0.8],
      [2.9, 0.1, z * 0.7],
      [2.3, -0.75, z * 0.8],
      [1.7, -0.7, z],
    ]),
    p.worn,
    { bevel: 0.1, wear: 0.2 },
  );
  const teeth = [
    [-1.7, 0.85, 0.5],
    [-0.75, 1.25, 0.56],
    [0.3, 0.55, 0.52],
    [1.25, 1.3, 0.54],
    [2.35, 1.5, 0.5],
  ].map(([x = 0, long = 1, thick = 0.5]) =>
    tooth(k, p, long, thick, -0.16)
      .flip("y")
      .at(x, 0.62 - Math.abs(x) * 0.02, 0),
  );
  return joined(
    bone,
    chin,
    ...teeth,
    ...torn(k, p.body, [
      [[-2.5, 0.4, 0.5], 172, 0.9],
      [[-2.5, -0.35, -0.5], 196, 1.1],
      [[-2.45, 0, 0.1], 185, 0.7],
    ]),
    k.hose(
      [
        [-1.9, -0.2, 0.62],
        [-2.7, 0.3, 1.1],
        [-3.1, -0.7, 1.6],
        [-1.8, -0.95, 2.1],
      ],
      0.13,
      p.rubber,
      9,
    ),
    k.fine && striped(k, 2.2, 0.4, 0.05, p.yellow).turn(0, 0, -2).at(-0.7, -0.3, 0.6),
  ).turn(-24, 0, 6);
}

function mini(k: Kit, p: Paints): Piece {
  const [ex, ey] = ELBOW;
  const hand = joined(
    forearm(k, p, p.orange),
    bucket(k, p, p.orange)
      .turn(0, 0, -34)
      .at(...WRIST),
  );
  return joined(digger(k, p, p.orange), hand.turn(0, 0, 42).at(ex, ey, 0))
    .at(-0.6, -0.5, 0)
    .grow(1.2)
    .turn(64, 0, 0)
    .turn(0, 0, -5);
}

function track(k: Kit, p: Paints): Piece {
  const { hind } = crawler(k, p);
  const wheel = k.fine ? hind.at(1.5, 0.66, 0) : drum(k, 1.05, 3.0, p.tread, 14);
  return joined(
    wheel.turn(0, 0, 40).at(-1.4, 0.1, 0),
    ...SIDES.map((s) =>
      tornBelt(k, p, [
        [-1.6, 1.1, s * 1.03],
        [-0.6, 1.05, s * 1.06],
        [0.6, 0.3 + s * 0.3, s * 1.15],
        [1.5, -0.8, s * 1.3],
        [2.9, -0.85, s * 1.75],
        [3.6 + s * 0.6, -0.4, s * 2.2],
      ]),
    ),
    k.fine && k.block(2.2, 0.5, 0.8, p.deep, 0.06).turn(0, 14, 12).at(-0.2, -0.2, 0.1),
  );
}

function pipes(k: Kit, p: Paints): Piece {
  const can = k.turn(
    [
      [0, -1.5],
      [0.72, -1.5],
      [0.82, -1.3],
      [0.82, 1.3],
      [0.72, 1.5],
      [0, 1.5],
    ],
    p.pipe,
    { sides: 14 },
  );
  return joined(
    stack(k, p, 5.2, false).turn(0, 0, -84).turn(0, 14, 0).at(-2.3, -0.35, -0.7),
    stack(k, p, 4.4, true).turn(0, 0, -70).turn(0, -32, 0).at(-1.9, 0.0, 0.6),
    can.turn(82, 28, 0).at(-1.6, -0.1, 0.4),
    k.fine &&
      k
        .prism(TEAR, 1.7, p.body, { bevel: 0.03, wear: 0.1 })
        .grow(1.5)
        .turn(0, 34, -12)
        .at(-2.6, -0.5, 0.7),
  );
}

export const WRECKS = { boom, weights, jaw, mini, track, pipes } satisfies Record<
  string,
  (k: Kit, p: Paints) => Piece
>;

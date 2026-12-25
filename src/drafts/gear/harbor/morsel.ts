import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import { hoses, stock, strut } from "./steel.ts";

const TORN: readonly P2[] = [
  [-2.1, -2.9],
  [1.9, -2.9],
  [1.9, 2.2],
  [1.1, 2.9],
  [0.3, 2.3],
  [-0.6, 3.1],
  [-1.3, 2.1],
  [-2.5, 1.7],
  [-1.9, 0.4],
  [-2.8, -0.8],
  [-2.2, -1.7],
];
const STUB: readonly P2[] = [
  [-2.55, 0],
  [2.55, 0],
  [2.55, 0.5],
  [1.9, 1.5],
  [1.4, 0.8],
  [0.5, 1.7],
  [-0.3, 0.9],
  [-1.3, 1.3],
  [-1.9, 0.5],
  [-2.55, 0.9],
];
const RUN = { long: 5.1, middle: -0.35, front: 1.78 };

function wall(k: Kit, long: number): Piece {
  const tile = k.paint({ color: 0xa8957c, rough: 0.72 });
  const glass = k.paint({ color: 0x1b262b, rough: 0.14 });
  const sash = k.paint({ color: 0xb9bdb9, rough: 0.45, metal: 0.5 });
  const piers = k.fine ? [-0.5, -0.17, 0.17, 0.5] : [-0.5, 0.5];
  return joined(
    stock(k, 0.34, 1.2, long, tile, 0).at(0, -1.55, 0),
    stock(k, 0.34, 0.55, long, tile, 0).at(0, 1.7, 0),
    ...piers.map((at) => stock(k, 0.38, 3, 0.5, tile, 0).at(0, 0.1, at * (long - 0.5))),
    stock(k, 0.06, 2.5, long - 0.6, glass, 0).at(-0.06, 0.2, 0),
    ...(k.fine ? [-0.33, 0, 0.33] : []).map((at) =>
      stock(k, 0.12, 2.4, 0.09, sash, 0).at(0, 0.2, at * (long - 0.5)),
    ),
    k.fine && stock(k, 0.12, 0.09, long - 0.6, sash, 0).at(0, 0.5, 0),
  );
}

export function morsel(k: Kit): Piece {
  const concrete = k.paint({ color: 0x9a958a, rough: 0.96 });
  const tile = k.paint({ color: 0xa8957c, rough: 0.72 });
  const rust = k.paint({ color: 0x74462e, rough: 0.9 });
  const wire = k.paint({ color: 0x1a1a1b, rough: 0.8 });
  const floor = (y: number) =>
    k.prism(TORN, 0.46, concrete, { bevel: 0.05, wear: 0 }).turn(90, 0, 0).at(0, y, 0);
  const bars: readonly (readonly [V3, V3])[] = [
    [
      [0.2, -2.2, 2.2],
      [0.5, -2.7, 4],
    ],
    [
      [-0.7, -2.2, 2.8],
      [-1.2, -1.6, 4.2],
    ],
    [
      [-2.2, -2.2, 0.6],
      [-3.9, -2.8, 0.9],
    ],
    [
      [-2.5, 2.2, -0.9],
      [-4, 2.8, -1.3],
    ],
    [
      [-1.9, 2.2, 1.6],
      [-3.1, 1.5, 2.7],
    ],
    [
      [0.8, 2.2, 2.6],
      [1, 3, 4.1],
    ],
    [
      [1.5, 2.6, -2.5],
      [1.9, 4.6, -2.9],
    ],
    [
      [1.2, 2.6, -2.2],
      [0.7, 4.3, -2.1],
    ],
  ];
  return joined(
    floor(-2.2),
    floor(2.2),
    stock(k, 0.8, 5.2, 0.8, concrete, 0.04).at(1.45, 0.1, -2.45),
    k.fine && stock(k, 0.6, 3.9, 0.6, concrete, 0.04).turn(9, 0, 4).at(-1.4, -0.1, 0.9),
    wall(k, RUN.long).at(RUN.front, 0, RUN.middle),
    wall(k, 3.8).turn(0, 90, 0).at(-0.1, 0, -2.78),
    k
      .prism(STUB, 0.32, tile, { bevel: 0.03, wear: 0 })
      .turn(0, 90, 0)
      .at(RUN.front, 2.4, RUN.middle),
    k.fine && stock(k, 1.1, 0.9, 0.5, tile, 0.04).turn(0, 0, 18).at(-1.6, -1.6, -1.1),
    ...(k.fine ? bars : bars.slice(0, 2)).map(([from, to]) => strut(k, from, to, 0.13, 0.13, rust)),
    hoses(
      k,
      [
        [
          [-1.2, 1.9, 1.2],
          [-1.9, 0.2, 2.1],
          [-1.5, -0.8, 2.7],
        ],
        [
          [-0.2, 1.9, 2],
          [-0.3, 0.6, 3],
          [0.3, -0.3, 3.1],
        ],
      ],
      0.07,
      wire,
    ),
  );
}

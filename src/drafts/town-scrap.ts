import { Blueprint } from "#/forge/index.ts";
import type { Draft, Kit, P2, Piece, V3 } from "#/forge/index.ts";
import { paintsOf, roll, shard, spikes } from "./gear/debris.ts";

const CORNER: readonly P2[] = [
  [-1.75, -0.35],
  [1.5, -0.35],
  [1.78, 0.5],
  [1.2, 1.42],
  [0.35, 1.2],
  [-0.4, 1.62],
  [-1.5, 1.2],
];
const RETURN: readonly P2[] = [
  [-0.9, -0.35],
  [0.95, -0.35],
  [1.1, 0.35],
  [0.4, 0.95],
  [-0.5, 1.15],
  [-0.9, 0.9],
];

function cooler(k: Kit): Piece[] {
  const white = k.paint({ color: 0xd2cfc4, rough: 0.5 });
  const dark = k.paint({ color: 0x2c2e2e, rough: 0.6 });
  const steel = k.paint({ color: 0x8d9290, rough: 0.35, metal: 0.6 });
  const fan: P2[] = [
    [0.33, 0],
    [0.33, 0.05],
    [0.28, 0.05],
    [0.28, 0],
  ];
  const parts = [
    k.block(0.98, 0.78, 0.36, white, 0.04),
    k
      .turn(fan, dark, { sides: k.fine ? 18 : 8 })
      .turn(90, 0, 0)
      .at(-0.14, 0, 0.18),
    k.block(0.6, 0.6, 0.02, dark, 0, 0).at(-0.14, 0, 0.175),
  ];
  if (k.fine)
    for (let n = -2; n <= 2; n++)
      parts.push(k.block(0.62, 0.018, 0.02, steel, 0, 0).at(-0.14, n * 0.12, 0.215));
  return parts;
}

function board(k: Kit): Piece[] {
  const red = k.paint({ color: 0xa83324, rough: 0.45 });
  const pale = k.paint({ color: 0xe0dccf, rough: 0.5 });
  const torn: P2[] = [
    [-0.95, -0.4],
    [0.7, -0.4],
    [0.95, -0.05],
    [0.6, 0.12],
    [0.8, 0.4],
    [-0.95, 0.4],
  ];
  return [
    k.prism(torn, 0.09, red, { bevel: 0.015, wear: 0.03, smooth: 5 }),
    k.block(0.9, 0.12, 0.03, pale, 0, 0).at(-0.35, 0.12, 0.05),
    k.block(0.6, 0.12, 0.03, pale, 0, 0).at(-0.5, -0.12, 0.05),
  ];
}

const draft: Draft = (k) => {
  const b = new Blueprint("town-scrap", k);
  b.wear = 0.5;
  const paints = paintsOf(k);
  const [grey, , light] = paints.concrete as [number, number, number];
  const tile = k.paint({ color: 0x9a6a4c, rough: 0.6 });
  const chunky = { bevel: 0.05, wear: 0.08, smooth: 5 };
  const lean = (piece: Piece): Piece => piece.turn(-14, 0, 6);
  const bars = (at: V3, count: number, long: number) => spikes(k, paints, at, count, long);
  return b.put(
    "root",
    lean(k.prism([...CORNER], 0.42, grey, chunky)),
    lean(
      k
        .prism(
          CORNER.map(([x, y]): P2 => [x * 0.94, y * 0.93]),
          0.05,
          tile,
          { smooth: 5 },
        )
        .at(0, 0.02, 0.24),
    ),
    lean(
      k
        .prism([...RETURN], 0.38, light, chunky)
        .turn(0, 90, 0)
        .at(-1.45, 0, -0.95),
    ),
    lean(k.block(2.7, 0.3, 1.5, grey, 0.05).at(-0.1, -0.42, -0.85)),
    ...bars([1.5, 0.5, 0], 5, 1.1),
    ...bars([0.1, 1.2, 0], 4, 0.9),
    ...bars([-1.4, 0.85, -1.1], 4, 0.8),
    ...cooler(k).map((piece) => piece.turn(12, 28, -16).at(0.55, 0.12, 0.72)),
    ...board(k).map((piece) => piece.turn(-58, -34, 8).at(0.75, -0.12, -1.35)),
    ...Array.from({ length: k.fine ? 9 : 4 }, () =>
      shard(k, roll(k, 0.4, 1.1), roll(k, 0.12, 0.3), roll(k, 0, 1) < 0.5 ? grey : light)
        .turn(roll(k, -30, 30), roll(k, 0, 360), roll(k, -30, 30))
        .at(roll(k, -1.5, 1.5), roll(k, -0.62, -0.3), roll(k, -1.5, 1.2)),
    ),
  );
};

export default draft;

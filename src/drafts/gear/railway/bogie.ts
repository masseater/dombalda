import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece } from "#/forge/index.ts";
import { railPaints } from "./paints.ts";

const AXLE = 0.95;
const WHEEL = 0.55;
const FRAME: readonly P2[] = [
  [-1.6, 0.8],
  [-0.78, 0.8],
  [-0.46, 0.52],
  [0.46, 0.52],
  [0.78, 0.8],
  [1.6, 0.8],
  [1.6, 0.98],
  [0.86, 1.04],
  [0.5, 0.86],
  [-0.5, 0.86],
  [-0.86, 1.04],
  [-1.6, 0.98],
];

function wheel(k: Kit, seen: boolean): Piece {
  const { iron, tread } = railPaints(k);
  const rim: readonly P2[] = [
    [WHEEL - 0.12, -0.1],
    [WHEEL + 0.05, -0.1],
    [WHEEL + 0.05, -0.04],
    [WHEEL - 0.02, 0],
    [WHEEL - 0.02, 0.1],
    [WHEEL - 0.12, 0.1],
  ];
  const web: readonly P2[] = [
    [WHEEL - 0.11, 0.06],
    [0.2, 0.02],
    [0, 0.12],
  ];
  const back: readonly P2[] = [
    [WHEEL - 0.11, -0.08],
    [0.2, 0],
    [0, -0.02],
  ];
  return joined(
    k.turn(rim, tread, { sides: 13 }),
    k.turn(web, iron, { sides: 9 }),
    seen && k.turn(back, iron, { sides: 9 }).flip("y").at(0, -0.1, 0),
  ).turn(90, 0, 0);
}

function box(k: Kit): Piece {
  const { iron, frame, grime } = railPaints(k);
  const spring: readonly P2[] = [
    [0.17, 0],
    [0.12, 0.07],
    [0.17, 0.14],
    [0.12, 0.21],
    [0.17, 0.28],
  ];
  const cap: readonly P2[] = [
    [0.2, 0],
    [0.17, 0.09],
    [0, 0.1],
  ];
  return joined(
    k.block(0.46, 0.42, 0.34, frame, 0, 0).at(0, WHEEL, 1.42),
    k.turn(spring, grime, { sides: 6 }).at(-0.02, WHEEL + 0.18, 1.42),
    k.turn(cap, iron, { sides: 8 }).turn(90, 0, 0).at(0, WHEEL, 1.59),
  );
}

export function bogie(k: Kit, seen = false): Piece {
  const { iron, frame, rubber, grime, mark } = railPaints(k);
  if (!k.fine) {
    const outline: P2[] = [
      [-1.5, 0.35],
      [-0.95, 0],
      [0.95, 0],
      [1.5, 0.35],
      [1.5, 1.05],
      [-1.5, 1.05],
    ];
    return k.prism(outline, 3, iron, { bevel: 0, wear: 0, smooth: 10 });
  }
  const bellows: readonly P2[] = [
    [0.34, 0],
    [0.46, 0.1],
    [0.42, 0.26],
    [0.3, 0.3],
  ];
  const near = joined(
    k.prism(FRAME, 0.26, frame, { bevel: 0, wear: 0.08, smooth: 20 }).at(0, 0, 1.42),
    ...[-1, 1].map((s) => box(k).at(s * AXLE, 0, 0)),
    ...[-1, 1].map((s) => wheel(k, seen).at(s * AXLE, WHEEL, 0.94)),
    k.turn(bellows, rubber, { sides: 9 }).at(0, 0.88, 1.36),
    k.rod([-0.95, 1.12, 1.66], [0.35, 1.12, 1.66], 0.075, grime, 6),
    k.rod([0.3, 1.12, 1.66], [0.95, 1.12, 1.66], 0.045, mark, 5),
    k.block(0.12, 0.5, 0.1, frame, 0, 0).at(1.66, 0.62, 1.38),
  );
  const both = joined(near, near.copy().flip("z"));
  if (!seen) return both;
  const motor: readonly P2[] = [
    [0.1, -0.62],
    [0.34, -0.58],
    [0.36, 0.4],
    [0.1, 0.56],
  ];
  const middle = [-1, 1].flatMap((s) => [
    k.rod([s * AXLE, WHEEL, -1.4], [s * AXLE, WHEEL, 1.4], 0.1, iron, 7),
    k.rod([s * 0.24, 0.74, -1.36], [s * 0.24, 0.74, 1.36], 0.13, frame, 7),
    k
      .turn(motor, grime, { sides: 11 })
      .turn(s > 0 ? 90 : -90, 0, 0)
      .at(s * 0.5, 0.52, 0),
    ...[-1, 1].map((e) => k.block(0.34, 0.16, 0.3, iron, 0, 0).at(s * 1.56, 0.46, e)),
  ]);
  return joined(both, ...middle);
}

export function wheelset(k: Kit): Piece {
  const { iron, grime } = railPaints(k);
  if (!k.fine) return k.rod([0, 0, -1.1], [0, 0, 1.1], 0.5, iron, 10);
  const near = wheel(k, true).at(0, 0, 0.94);
  const gear: readonly P2[] = [
    [0.1, -0.24],
    [0.36, -0.2],
    [0.36, 0.2],
    [0.1, 0.24],
  ];
  return joined(
    near,
    near.copy().flip("z"),
    k.rod([0, 0, -1.45], [0, 0, 1.45], 0.1, iron, 7),
    k.turn(gear, grime, { sides: 11 }).turn(90, 0, 0).at(0, 0, 0.2),
  );
}

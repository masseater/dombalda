import { joined } from "#/forge/index.ts";
import type { Draft, Kit, Piece } from "#/forge/index.ts";
import { sign, words } from "./gear/signs.ts";
import { car, carPaints, parked, plateOf } from "./street/car.ts";
import type { CarShape } from "./street/car.ts";

const SHAPE: CarShape = {
  wide: 1.7,
  sill: 0.2,
  tyre: 0.32,
  axles: [1.38, -1.37],
  deck: [
    [2.2, 0.56],
    [2.16, 0.78],
    [1.92, 0.9],
    [1.2, 1.02],
    [-2.12, 1.04],
    [-2.2, 0.75],
  ],
  foot: [
    [1.22, 1],
    [-2.06, 1.03],
  ],
  roof: [
    [0.5, 1.7],
    [-1.8, 1.7],
  ],
  tight: 0.12,
  posts: [0.38, 0.78],
  tail: 0.14,
  light: 0.72,
  doors: [0.9, -0.1, -1.1],
  slide: true,
};
const FIRM = words("汐見交通", { wide: 1.15, high: 0.26, ink: "#1a1c1c", size: 0.23 });
const ROOF = words("汐見", { wide: 0.56, high: 0.2, ink: "#1c5d33", fill: "#ffe9b0", size: 0.17 });
const EMPTY = words("空車", { wide: 0.34, high: 0.15, ink: "#ff3a1c", size: 0.13, letters: "dot" });

function marks(k: Kit): Piece {
  const yellow = k.paint({ color: 0xe0a51e, rough: 0.28 });
  const shine = k.paint({ color: 0xffe2a0, rough: 0.3, glow: 1.3 });
  const board = k.paint({ color: 0x0c0b0a, rough: 0.4, glow: 0.9 });
  const lamp = k.block(0.17, 0.2, 0.56, shine, 0.04, 0).at(-0.1, 1.85, 0);
  if (!k.fine) return lamp;
  return joined(
    lamp,
    ...[1, -1].flatMap((s) => [
      sign(k, ROOF, shine)
        .turn(0, s * 90, 0)
        .at(-0.1 + s * 0.09, 1.85, 0),
      sign(k, FIRM, yellow)
        .turn(0, s > 0 ? 0 : 180, 0)
        .at(-0.55, 0.72, s * 0.853),
    ]),
    sign(k, EMPTY, board).turn(-20, 90, 0).at(1.06, 1.17, -0.42),
  );
}

const draft: Draft = (k) => {
  const yellow = k.paint({ color: 0xe0a51e, rough: 0.28 });
  const p = { ...carPaints(k), body: yellow, roof: yellow };
  const plate = plateOf("あ", "15-22", "#1d5a37", "#f3f3ea");
  return parked("taxi", k).put("root", car(k, SHAPE, p, plate), marks(k));
};

export default draft;

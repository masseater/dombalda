import type { Draft, Kit, Piece, V3 } from "#/forge/index.ts";
import type { Label } from "#/label/index.ts";
import { sign } from "./gear/signs.ts";
import { parked } from "./street/car.ts";

const [WIDE, DEEP, HIGH] = [5.8, 4, 3];
const THICK = 0.16;
const FRONT = DEEP / 2;
const DOOR = { from: -0.8, to: 0.7, high: 2.3 } as const;

const NAME: Label = {
  wide: 5.8,
  high: 0.66,
  fine: 60,
  marks: [
    { rect: [0, 0, 5.8, 0.66], fill: "#f2f0e8" },
    { rect: [0, 0.6, 5.8, 0.06], fill: "#20364e" },
    { text: "汐見駅前交番", at: [1.9, 0.33], size: 0.44, fill: "#15181a", weight: 900 },
    { text: "KOBAN", at: [4.55, 0.33], size: 0.36, fill: "#20364e", letters: "latin" },
  ],
};

const NOTICE: Label = {
  wide: 1.5,
  high: 1.2,
  fine: 80,
  marks: [
    { rect: [0, 0, 1.5, 1.2], fill: "#f3f0e4" },
    { rect: [0, 0, 1.5, 0.34], fill: "#c4281c" },
    { text: "避難指示", at: [0.75, 0.18], size: 0.25, fill: "#fff6e6", weight: 900 },
    { text: "この地区は", at: [0.75, 0.53], size: 0.17, fill: "#15181a", weight: 900 },
    { text: "避難を終えました", at: [0.75, 0.76], size: 0.155, fill: "#15181a", weight: 900 },
    { text: "巡回中", at: [0.75, 1.02], size: 0.17, fill: "#c4281c", weight: 900 },
  ],
};

const ROOM: Label = {
  wide: 3.5,
  high: 2.6,
  fine: 44,
  marks: [
    { rect: [0, 0, 3.5, 2.6], fill: "#d9d4c4" },
    { rect: [0, 2.2, 3.5, 0.4], fill: "#8d897c" },
    { rect: [0.2, 0.5, 1.5, 1.15], fill: "#e9efe6" },
    { path: "M0.2 1.2 L0.7 1.05 L1.1 1.3 L1.7 1.1 V1.65 H0.2Z", fill: "#9cc0cf" },
    { rect: [0.62, 0.5, 0.05, 1.15], fill: "#c9893a" },
    { rect: [0.2, 0.82, 1.5, 0.04], fill: "#c9893a" },
    { rect: [1.18, 0.5, 0.03, 1.15], fill: "#8a8f8c" },
    { disc: [2.2, 0.62, 0.17], fill: "#f7f6ee" },
    { path: "M2.2 0.62 L2.2 0.5 M2.2 0.62 L2.29 0.66", line: "#1b1d1c", width: 0.025 },
    { rect: [2.55, 0.7, 0.75, 1.9], fill: "#7b8480" },
    { rect: [2.62, 0.8, 0.61, 0.5], fill: "#3d4643" },
    { rect: [2.62, 1.4, 0.61, 0.5], fill: "#a4aaa4" },
  ],
};

const draft: Draft = (k: Kit) => {
  const wall = k.paint({ color: 0xc9bfa8, rough: 0.75 });
  const dark = k.paint({ color: 0x3a3f40, rough: 0.55, metal: 0.3 });
  const floor = k.paint({ color: 0x8b877c, rough: 0.8 });
  const plain = k.paint({ color: 0xffffff, rough: 0.5 });
  const lit = k.paint({ color: 0xffffff, rough: 0.5, glow: 0.5 });
  const tube = k.paint({ color: 0xf4f7f2, rough: 0.4, glow: 2.2 });
  const red = k.paint({ color: 0xffffff, rough: 0.2, glow: 2.4, team: "lamp" });
  const box = (size: V3, at: V3, paint: number, bevel = 0): Piece =>
    k.block(...size, paint, bevel, 0).at(...at);
  const side = WIDE / 2 - THICK / 2;
  const solid = WIDE / 2 - DOOR.to;
  const pane = DOOR.from + WIDE / 2;
  const mid = HIGH / 2 + 0.15;
  const front = [
    box([solid, HIGH, THICK], [DOOR.to + solid / 2, mid, FRONT - THICK / 2], wall),
    box([pane, 0.75, THICK], [DOOR.from - pane / 2, 0.52, FRONT - THICK / 2], wall),
    box(
      [WIDE - solid, HIGH - DOOR.high, THICK],
      [-solid / 2, DOOR.high + 0.15 + (HIGH - DOOR.high) / 2, FRONT - THICK / 2],
      wall,
    ),
    ...[-WIDE / 2 + 0.1, -1.85, DOOR.from, DOOR.to].map((x) =>
      box([0.07, DOOR.high, 0.1], [x, DOOR.high / 2 + 0.15, FRONT - 0.03], dark),
    ),
  ];
  const inside = [
    sign(k, ROOM, lit).at(-1.05, 1.5, -FRONT + THICK + 0.02),
    ...[-1.9, -0.2].map((x) => box([1.3, 0.06, 0.16], [x, HIGH + 0.08, 0.3], tube)),
    box([1.5, 0.72, 0.65], [-1.7, 0.5, -0.4], dark),
    box([0.44, 0.06, 0.42], [-0.35, 0.44, -0.5], dark).turn(0, 0, 0),
    box([0.06, 0.5, 0.42], [-0.12, 0.42, -0.5], dark),
  ];
  const globe = k.turn(
    [
      [0.05, 0.36],
      [0.15, 0.3],
      [0.2, 0.18],
      [0.15, 0.05],
      [0, 0],
    ],
    red,
    { sides: k.fine ? 12 : 7 },
  );
  return parked("koban", k, 0.08).put(
    "root",
    box([WIDE + 0.5, 0.15, DEEP + 0.7], [0, 0.075, 0.1], floor),
    ...[side, -side].map((x) => box([THICK, HIGH, DEEP], [x, mid, 0], wall)),
    box([WIDE, HIGH, THICK], [0, mid, -FRONT + THICK / 2], wall),
    ...front,
    ...(k.fine ? inside : [inside[0]!]),
    box([WIDE + 0.7, 0.24, DEEP + 1.1], [0, HIGH + 0.27, 0.2], dark, 0.03),
    box([WIDE + 0.1, 0.78, 0.12], [0, HIGH + 0.62, FRONT + 0.5], dark),
    sign(k, NAME, lit).at(0, HIGH + 0.62, FRONT + 0.57),
    sign(k, NOTICE, plain).at(1.85, 1.75, FRONT + 0.02),
    globe.at(-0.05, HIGH - 0.24, FRONT + 0.36),
    box([1.4, 0.9, 1], [1.6, HIGH + 0.8, -0.9], floor, 0.03),
  );
};

export default draft;

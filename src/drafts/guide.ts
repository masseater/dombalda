import { Blueprint, joined } from "#/forge/index.ts";
import type { Draft, Kit, Piece, V3 } from "#/forge/index.ts";
import type { Label, Mark } from "#/label/index.ts";
import { sign } from "./gear/signs.ts";
import { pipe } from "./gear/steel.ts";

const SNAP = 0.4;
const [WIDE, HIGH, REACH, UP] = [4.4, 2.3, 3.5, 6.35];
const WHITE = "#f4f6f3";

type Way = "ahead" | "left" | "right";

const ARROWS: Record<Way, string> = {
  ahead: "l-0.16 0.24 h0.1 v0.5 h0.12 v-0.5 h0.1 z",
  left: "l0.24 -0.16 v0.1 h0.5 v0.12 h-0.5 v0.1 z",
  right: "l-0.24 -0.16 v0.1 h-0.5 v0.12 h0.5 v0.1 z",
};
const TIPS: Record<Way, number> = { ahead: 0, left: -0.36, right: 0.36 };

const row = (way: Way, y: number, say: string, latin: string): Mark[] => [
  { path: `M${0.62 + TIPS[way]} ${way === "ahead" ? y - 0.36 : y} ${ARROWS[way]}`, fill: WHITE },
  { text: say, at: [1.3, y - 0.1], size: 0.46, fill: WHITE, weight: 900, align: "left" },
  { text: latin, at: [1.32, y + 0.24], size: 0.18, fill: WHITE, letters: "latin", align: "left" },
];

const board = (fill: string, rows: readonly Mark[]): Label => ({
  wide: WIDE,
  high: HIGH,
  fine: 56,
  marks: [
    { rect: [0, 0, WIDE, HIGH], fill },
    { path: `M0.06 0.06 H${WIDE - 0.06} V${HIGH - 0.06} H0.06Z`, line: WHITE, width: 0.04 },
    ...rows,
  ],
});

const BOARDS = {
  tower: board("#1b4a9c", [
    ...row("ahead", 0.62, "大汐タワー", "Oshio Tower"),
    ...row("left", 1.6, "汐見駅", "Shiomi Sta."),
    { text: "1.2km", at: [3.85, 0.6], size: 0.3, fill: WHITE, letters: "latin" },
  ]),
  port: board("#1b4a9c", [
    ...row("ahead", 0.62, "大汐港", "Oshio Port"),
    ...row("right", 1.6, "市役所", "City Hall"),
    { text: "国道 608", at: [3.72, 1.62], size: 0.24, fill: WHITE },
  ]),
  bypass: board("#1d7a4a", [
    ...row("ahead", 0.62, "湾岸線 入口", "Bay Route Ent."),
    ...row("left", 1.6, "沖ノ台", "Okinodai"),
    { text: "300m", at: [3.85, 1.6], size: 0.3, fill: WHITE, letters: "latin" },
  ]),
} as const;

const ALERT: Label = {
  wide: WIDE,
  high: HIGH,
  fine: 56,
  marks: [
    { rect: [0, 0, WIDE, HIGH], fill: "#060706" },
    { text: "緊急", at: [0.95, 0.62], size: 0.62, fill: "#ff5a36", weight: 900, letters: "dot" },
    {
      text: "巨獣警報",
      at: [2.95, 0.62],
      size: 0.56,
      fill: "#ffb43c",
      weight: 900,
      letters: "dot",
    },
    {
      text: "全車 退避",
      at: [2.2, 1.62],
      size: 0.74,
      fill: "#ffb43c",
      weight: 900,
      letters: "dot",
    },
  ],
};

function post(k: Kit, steel: number): Piece {
  const arm = (y: number, x: number): V3 => [x, y, 0];
  return joined(
    k.rod([0, SNAP, 0], [0, UP + HIGH / 2 + 0.1, 0], 0.15, steel, 10),
    ...[-0.62, 0.62].map((by) =>
      pipe(arm(UP + by, 0), arm(UP + by, REACH + WIDE / 2 - 0.3), 0.07, steel, 6),
    ),
    ...(k.fine
      ? [-1.4, 0, 1.4].map((x) =>
          k.block(0.07, HIGH - 0.2, 0.05, steel, 0, 0).at(REACH + x, UP, 0.09),
        )
      : []),
  );
}

const draft: Draft = (k) => {
  const b = new Blueprint("guide", k);
  b.wear = 0.1;
  b.shading = { rounds: 0, far: 0.6, rays: 20 };
  const steel = k.paint({ color: 0xa4a9a7, rough: 0.45, metal: 0.4 });
  const face = k.paint({ color: 0xffffff, rough: 0.4 });
  b.put(
    "root",
    joined(
      k.block(0.7, 0.08, 0.7, steel, 0, 0).at(0, 0.04, 0),
      k.rod([0, 0, 0], [0, SNAP, 0], 0.17, steel, 10),
    ),
  );
  b.joint("top", "root", [0, SNAP, 0]);
  b.put("top", post(k, steel).at(0, -SNAP, 0));
  for (const [name, label] of Object.entries(BOARDS)) {
    b.joint(name, "top", [REACH, UP, 0.16]);
    b.put(
      name,
      joined(k.block(WIDE, HIGH, 0.05, steel, 0, 0), sign(k, label, face).at(0, 0, 0.03)),
    );
  }
  const led = k.paint({ color: 0xffffff, rough: 0.5, glow: 1.5 });
  const dark = k.paint({ color: 0x1d2020, rough: 0.6 });
  b.joint("alert", "top", [REACH, UP, 0.16]);
  b.put(
    "alert",
    joined(
      k.block(WIDE + 0.24, HIGH + 0.24, 0.34, dark, 0.02, 0),
      sign(k, ALERT, led).at(0, 0, 0.175),
    ),
  );
  return b;
};

export default draft;

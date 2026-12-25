import { joined } from "#/forge/index.ts";
import type { Draft, Kit, P2, Piece, V3 } from "#/forge/index.ts";
import type { Label } from "#/label/index.ts";
import { sign } from "./gear/signs.ts";
import { carPaints, carWheel, parked, plateOf } from "./street/car.ts";
import type { CarPaints } from "./street/car.ts";

const SIDES = [1, -1] as const;
const BOX = { long: 3.3, high: 2.02, wide: 1.92, x: -0.86, y: 1.86 } as const;
const GREEN = "#1f7a4d";

const flank = (way: 1 | -1): Label => {
  const { long, high } = BOX;
  const x = (at: number) => (way > 0 ? at : long - at);
  return {
    wide: long,
    high,
    fine: 80,
    marks: [
      {
        path: `M${x(0)} 1.5 Q${x(0.9)} 1.18 ${x(1.7)} 1.46 T${x(3.3)} 1.36 L${x(3.3)} 2.02 L${x(0)} 2.02Z`,
        fill: GREEN,
      },
      {
        path: `M${x(0)} 1.42 Q${x(0.9)} 1.1 ${x(1.7)} 1.38 T${x(3.3)} 1.28`,
        line: "#e2912a",
        width: 0.05,
      },
      { text: "しおかぜ便", at: [long / 2, 0.66], size: 0.56, fill: GREEN, letters: "round" },
      { text: "まちと港の宅配", at: [long / 2, 1.08], size: 0.17, fill: "#3b4742" },
    ],
  };
};

const REAR: Label = {
  wide: BOX.wide,
  high: BOX.high,
  fine: 70,
  marks: [
    { path: "M0.96 0.05 L0.96 1.97", line: "#5b6362", width: 0.03 },
    { path: "M0.7 0.05 L0.7 1.97 M1.22 0.05 L1.22 1.97", line: "#8b9391", width: 0.04 },
    { text: "しおかぜ便", at: [0.96, 0.4], size: 0.24, fill: GREEN, letters: "round" },
    { rect: [0, 1.86, 1.92, 0.16], fill: GREEN },
  ],
};
const DOOR: Label = {
  wide: 1.1,
  high: 0.74,
  fine: 80,
  marks: [
    {
      path: "M0.06 0.02 L0.06 0.7 L0.36 0.7 M0.98 0.02 L0.98 0.4",
      line: "rgba(8,9,11,0.7)",
      width: 0.022,
    },
    { text: "しおかぜ便", at: [0.52, 0.32], size: 0.15, fill: GREEN, letters: "round" },
    { text: "汐見営業所", at: [0.52, 0.52], size: 0.1, fill: "#3b4742" },
    { rect: [0.1, 0.12, 0.17, 0.035], fill: "#141517" },
  ],
};

function cab(k: Kit, p: CarPaints): Piece {
  const line: P2[] = [
    [0.95, 0.5],
    [2.42, 0.5],
    [2.46, 1.02],
    [2.4, 1.22],
    [2.14, 2.06],
    [1.98, 2.16],
    [0.95, 2.16],
  ];
  const window: P2[] = [
    [1.24, 1.28],
    [2.24, 1.28],
    [2.03, 1.98],
    [1.24, 1.98],
  ];
  const box = (size: V3, spot: V3, paint: number) => k.block(...size, paint, 0.02, 0).at(...spot);
  return joined(
    k.prism(line, 1.72, p.body, { bevel: 0.05, wear: 0 }),
    k.panel(1.5, 0.84, p.glass).turn(0, 90, 0).turn(0, 0, 17.2).at(2.285, 1.66, 0),
    ...SIDES.flatMap((s) => [
      k.prism(window, 0.02, p.glass, { bevel: 0 }).at(0, 0, s * 0.862),
      k.fine &&
        sign(k, DOOR, p.body)
          .turn(0, s > 0 ? 0 : 180, 0)
          .at(1.62, 0.9, s * 0.866),
      box([0.1, 0.16, 0.3], [2.43, 0.8, s * 0.62], p.head),
      box([0.08, 0.08, 0.16], [2.43, 0.62, s * 0.7], p.amber),
      box([0.06, 0.34, 0.16], [2.3, 1.62, s * 1.06], p.dark),
    ]),
    box([0.06, 0.14, 1], [2.45, 0.8, 0], p.dark),
    box([0.1, 0.2, 1.7], [2.46, 0.5, 0], p.dark),
    k.fine &&
      k
        .plate(plateOf("を", "58-03", "#1d5a37", "#f3f3ea"))
        .turn(0, 90, 0)
        .at(2.52, 0.52, 0),
  );
}

function cargo(k: Kit, p: CarPaints): Piece {
  const { long, high, wide, x, y } = BOX;
  const alloy = k.paint({ color: 0xaab0b0, rough: 0.4, metal: 0.5 });
  const rear = x - long / 2;
  const box = (size: V3, spot: V3, paint: number, bevel = 0) =>
    k.block(...size, paint, bevel, 0).at(...spot);
  return joined(
    box([long, high, wide], [x, y, 0], p.body, 0.03),
    ...SIDES.flatMap((s) => [
      box([long + 0.02, 0.07, 0.05], [x, y + high / 2 - 0.02, (s * wide) / 2], alloy),
      box([long + 0.02, 0.09, 0.05], [x, y - high / 2 + 0.03, (s * wide) / 2], alloy),
      box([0.05, high, 0.05], [rear, y, (s * wide) / 2], alloy),
      box([0.07, 0.14, 0.34], [rear + 0.06, 0.66, s * 0.72], p.tail),
      box([0.07, 0.07, 0.14], [rear + 0.05, 0.54, s * 0.72], p.amber),
      sign(k, flank(s), p.body)
        .turn(0, s > 0 ? 0 : 180, 0)
        .at(x, y, s * (wide / 2 + 0.006)),
    ]),
    k.fine &&
      sign(k, REAR, p.body)
        .turn(0, -90, 0)
        .at(rear - 0.006, y, 0),
    box([4.4, 0.18, 0.7], [0, 0.66, 0], p.dark),
    box([0.08, 0.12, 1.7], [rear + 0.04, 0.44, 0], p.dark),
    box([0.9, 0.36, 0.4], [-0.2, 0.52, 0.72], p.dark),
    k.fine &&
      k
        .plate(plateOf("を", "58-03", "#1d5a37", "#f3f3ea"))
        .turn(0, -90, 0)
        .at(rear - 0.01, 0.6, 0),
  );
}

const draft: Draft = (k) => {
  const white = k.paint({ color: 0xeceee9, rough: 0.35 });
  const p = { ...carPaints(k), body: white };
  return parked("van", k).put(
    "root",
    cab(k, p),
    cargo(k, p),
    ...[1.62, -1.32].flatMap((x) =>
      SIDES.map((s) => carWheel(k, p, 0.36, 0.24, s).at(x, 0.36, s * 0.78)),
    ),
  );
};

export default draft;

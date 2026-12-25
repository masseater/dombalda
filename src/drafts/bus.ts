import { joined } from "#/forge/index.ts";
import type { Draft, Kit, P2, Piece, V3 } from "#/forge/index.ts";
import type { Label } from "#/label/index.ts";
import { sign } from "./gear/signs.ts";
import { carPaints, carWheel, parked, plateOf } from "./street/car.ts";
import type { CarPaints } from "./street/car.ts";

const SIDES = [1, -1] as const;
const [FRONT, REAR, HALF, TOP] = [5.2, -5.2, 1.245, 3.02];
const GREEN = "#2f7d5b";

const flank = (way: 1 | -1): Label => {
  const x = (at: number) => (way > 0 ? at : 10 - at);
  return {
    wide: 10,
    high: 0.94,
    fine: 50,
    marks: [
      { rect: [0, 0.42, 10, 0.3], fill: GREEN },
      { rect: [0, 0.36, 10, 0.035], fill: "#d8a02c" },
      {
        path: `M${x(6.6)} 0.42 L${x(7.6)} 0 L${x(8.3)} 0 L${x(7.3)} 0.42Z`,
        fill: GREEN,
      },
      {
        text: "汐見バス",
        at: [way > 0 ? 3.75 : 6.25, 0.2],
        size: 0.3,
        fill: GREEN,
        letters: "round",
      },
      { text: "SHIOMI BUS", at: [way > 0 ? 5.45 : 4.55, 0.22], size: 0.17, fill: "#3d4744" },
    ],
  };
};

const route = (wide: number, high: number): Label => ({
  wide,
  high,
  fine: 80,
  marks: [
    {
      text: "港04",
      at: [wide * 0.14, high * 0.5],
      size: high * 0.6,
      fill: "#ffa13a",
      letters: "dot",
    },
    {
      text: "汐見駅前",
      at: [wide * 0.6, high * 0.5],
      size: high * 0.74,
      fill: "#ffa13a",
      letters: "dot",
    },
  ],
});

function shell(k: Kit, p: CarPaints): Piece {
  const ring = (x: number, half: number, low: number, top: number): V3[] => {
    const line: P2[] = [
      [half - 0.06, low],
      [half, low + 0.12],
      [half, top - 0.34],
      [half - 0.09, top - 0.1],
      [half - 0.3, top],
    ];
    return [
      ...line.map(([z, y]): V3 => [x, y, z]),
      ...line.toReversed().map(([z, y]): V3 => [x, y, -z]),
    ];
  };
  return k.loft(
    [
      ring(FRONT, HALF - 0.14, 0.42, TOP - 0.14),
      ring(FRONT - 0.1, HALF - 0.03, 0.36, TOP - 0.03),
      ring(FRONT - 0.3, HALF, 0.34, TOP),
      ring(REAR + 0.16, HALF, 0.34, TOP),
      ring(REAR, HALF - 0.08, 0.42, TOP - 0.1),
    ],
    p.body,
    { smooth: 34 },
  );
}

function windows(k: Kit, room: number): Piece {
  const [low, high] = [1.32, 2.42];
  const pane = (x0: number, x1: number, s: 1 | -1, y0 = low, y1 = high) =>
    k
      .panel(x1 - x0, y1 - y0, room)
      .turn(0, s > 0 ? 0 : 180, 0)
      .at((x0 + x1) / 2, (y0 + y1) / 2, s * (HALF + 0.008));
  if (!k.fine) return joined(pane(-4.9, 4.7, 1), pane(-4.9, 4.7, -1));
  const right = Array.from({ length: 7 }, (_, n) => pane(-4.86 + n * 1.36, -3.6 + n * 1.36, 1));
  const left = [
    [-4.86, -3.6],
    [-3.5, -2.24],
    [-2.14, -1.12],
    [0.3, 1.5],
    [1.6, 2.86],
  ].map(([a, b]) => pane(a!, b!, -1));
  const doors = [-0.95, 3.1].flatMap((x) => [
    pane(x, x + 0.52, -1, 0.5, 2.5),
    pane(x + 0.58, x + 1.1, -1, 0.5, 2.5),
  ]);
  return joined(...right, ...left, ...doors);
}

function face(k: Kit, p: CarPaints, led: number): Piece {
  const box = (size: V3, spot: V3, paint: number, bevel = 0.02) =>
    k.block(...size, paint, bevel, 0).at(...spot);
  return joined(
    box([0.06, 1.24, 2.16], [FRONT - 0.005, 1.78, 0], p.glass, 0.03),
    box([0.07, 0.34, 1.6], [FRONT + 0.004, 2.62, 0], led, 0.02),
    k.fine &&
      sign(k, route(1.5, 0.28), led)
        .turn(0, 90, 0)
        .at(FRONT + 0.045, 2.62, 0),
    k.fine &&
      sign(k, route(1.1, 0.24), led)
        .turn(0, 180, 0)
        .at(2.3, 2.62, -HALF - 0.012),
    box([0.1, 0.24, 2.3], [FRONT, 0.5, 0], p.dark, 0.04),
    ...SIDES.flatMap((s) => [
      box([0.08, 0.2, 0.42], [FRONT + 0.01, 0.84, s * 0.82], p.head),
      box([0.08, 0.1, 0.2], [FRONT, 1.02, s * 0.94], p.amber),
      box([0.08, 0.42, 0.18], [REAR - 0.01, 0.98, s * 1], p.tail),
      box([0.08, 0.16, 0.18], [REAR - 0.01, 1.3, s * 1], p.amber),
      box([0.12, 0.46, 0.2], [FRONT + 0.22, 2.1, s * 1.36], p.dark),
      k.fine && box([0.3, 0.05, 0.05], [FRONT + 0.1, 2.38, s * 1.28], p.dark, 0),
    ]),
    box([0.05, 0.9, 1.9], [REAR - 0.004, 2.02, 0], p.glass, 0.02),
    box([0.05, 0.5, 1.5], [REAR - 0.004, 0.86, 0], p.dark),
    box([2.6, 0.2, 1.6], [-1.2, TOP + 0.08, 0], p.body, 0.06),
    k.fine &&
      k
        .plate(plateOf("か", "20-41", "#e8e8e2"))
        .turn(0, 90, 0)
        .at(FRONT + 0.06, 0.52, 0),
  );
}

const draft: Draft = (k) => {
  const cream = k.paint({ color: 0xe9e3d0, rough: 0.35 });
  const room = k.paint({ color: 0x1a2226, rough: 0.06, metal: 0.35 });
  const led = k.paint({ color: 0x0b0b0b, rough: 0.3, glow: 1.2 });
  const p = { ...carPaints(k), body: cream };
  return parked("bus", k).put(
    "root",
    shell(k, p),
    windows(k, room),
    face(k, p, led),
    ...SIDES.map((s) =>
      sign(k, flank(s), cream)
        .turn(0, s > 0 ? 0 : 180, 0)
        .at(-0.1, 0.82, s * (HALF + 0.006)),
    ),
    ...[2.62, -2.9].flatMap((x) =>
      SIDES.flatMap((s) => [
        k.fine &&
          k
            .turn(
              [
                [0.56, 0],
                [0.47, 0.002],
              ],
              p.dark,
              { sides: 16 },
            )
            .turn(s * 90, 0, 0)
            .at(x, 0.5, s * (HALF + 0.009)),
        carWheel(k, p, 0.48, 0.28, s).at(x, 0.48, s * (HALF - 0.07)),
      ]),
    ),
  );
};

export default draft;

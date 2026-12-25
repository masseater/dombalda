import { Blueprint, joined } from "#/forge/index.ts";
import type { Draft, Kit, P2, Piece, V3 } from "#/forge/index.ts";
import type { Label } from "#/label/index.ts";
import { beacon } from "./gear/radio.ts";
import { sign, stripes, words } from "./gear/signs.ts";
import { beam, pipe } from "./gear/steel.ts";
import { box, ladder, lampPair, rail, truckPaints, wheel } from "./gear/truck.ts";
import type { TruckPaints } from "./gear/truck.ts";

const HIGH = 0.56;
const AXLES = { steer: [4.35, 2.55], drive: [-2.5, -3.8] } as const;
const SIDES = [1, -1] as const;
const BOOM = [
  { name: "boom1", from: [2.75, 3.12, 0], way: -1, long: 8.2, deep: 0.5, wide: 0.52 },
  { name: "boom2", from: [-5.45, 3.6, 0], way: 1, long: 7.9, deep: 0.42, wide: 0.44 },
  { name: "boom3", from: [2.45, 4, 0], way: -1, long: 7.4, deep: 0.34, wide: 0.36 },
  { name: "boom4", from: [-4.95, 4.32, 0], way: 1, long: 7, deep: 0.27, wide: 0.28 },
] as const;

const FIRM: Label = {
  wide: 6.6,
  high: 0.62,
  fine: 56,
  marks: [
    { text: "大汐圧送", at: [1.3, 0.33], size: 0.54, fill: "#f4f1e6", weight: 900 },
    { text: "OSHIO PUMP SERVICE", at: [4.65, 0.35], size: 0.3, fill: "#f4f1e6", letters: "latin" },
  ],
};
const DOOR: Label = {
  wide: 1.1,
  high: 0.6,
  fine: 80,
  marks: [
    { text: "大汐圧送", at: [0.55, 0.18], size: 0.24, fill: "#22303a", weight: 900 },
    { text: "PM-36", at: [0.55, 0.44], size: 0.23, fill: "#22303a", letters: "latin" },
  ],
};
const BADGE = words("OSHIO", { wide: 1.2, high: 0.24, ink: "#22303a", letters: "latin" });
const PLATE: Label = {
  wide: 0.66,
  high: 0.33,
  fine: 120,
  marks: [
    { rect: [0, 0, 0.66, 0.33], fill: "#1d5a37" },
    { text: "大汐 800", at: [0.33, 0.08], size: 0.1, fill: "#f3f3ea" },
    { text: "は 36-07", at: [0.33, 0.22], size: 0.13, fill: "#f3f3ea", letters: "sign" },
  ],
};
const WARN = words("ブーム旋回 注意", {
  wide: 2.4,
  high: 0.4,
  size: 0.27,
  ink: "#1b1b1b",
  fill: "#e9c52a",
});

function chassis(k: Kit, p: TruckPaints): Piece {
  return joined(
    ...SIDES.flatMap((s) => [
      box(k, [10.6, 0.3, 0.12], [-0.3, 0.98, s * 0.42], p.dark, 0.02),
      box(k, [1.5, 0.62, 0.62], [0.9, 0.86, s * 0.96], s > 0 ? p.steel : p.second, 0.12),
      box(k, [0.9, 0.5, 0.5], [-0.5, 0.86, s * 0.98], s > 0 ? p.dark : p.steel, 0.06),
      box(k, [2.5, 0.08, 0.62], [-3.15, 1.22, s * 0.9], p.dark, 0.02),
      box(k, [0.05, 0.5, 0.6], [-4.5, 0.72, s * 0.94], p.dark, 0),
      k.fine &&
        joined(
          ...[-2.5, -1.3, 0, 1.2].map((x) =>
            pipe([x, 0.62, s * 1.24], [x, 1.22, s * 1.24], 0.025, p.steel, 4),
          ),
          pipe([-1.7, 0.62, s * 1.24], [1.8, 0.62, s * 1.24], 0.03, p.steel, 4),
        ),
    ]),
    ...[...AXLES.steer, ...AXLES.drive].map((x) =>
      k.rod([x, HIGH, -0.8], [x, HIGH, 0.8], 0.1, p.frame, 8),
    ),
    box(k, [0.7, 0.4, 0.6], [-3.15, 0.8, 0], p.frame, 0.08),
    k.fine && k.rod([-2.4, 0.86, 0], [2.4, 0.9, 0], 0.07, p.steel, 8),
  );
}

function cab(k: Kit, p: TruckPaints): Piece {
  const outline: P2[] = [
    [3.95, 0.72],
    [5.96, 0.72],
    [6.06, 1.5],
    [5.94, 1.86],
    [5.66, 2.86],
    [5.34, 3.02],
    [4.08, 3.02],
    [3.95, 2.86],
  ];
  const side = (line: P2[], s: 1 | -1, paint: number, out = 1.262): Piece =>
    k.prism(line, 0.03, paint, { bevel: 0 }).at(0, 0, s * out);
  const window: P2[] = [
    [4.62, 1.92],
    [5.68, 1.92],
    [5.46, 2.74],
    [4.62, 2.74],
  ];
  return joined(
    k.prism(outline, 2.48, p.second, { bevel: 0.07 }),
    ...SIDES.flatMap((s) => [
      side(window, s, p.glass),
      side(
        [
          [4.06, 0.98],
          [5.98, 0.98],
          [5.99, 1.24],
          [4.06, 1.24],
        ],
        s,
        p.first,
      ),
      box(k, [0.5, 0.86, 0.05], [4.26, 2.3, s * 1.25], p.glass, 0),
      k.fine && box(k, [0.02, 1.74, 0.02], [4.55, 1.86, s * 1.258], p.dark, 0),
      k.fine && box(k, [0.2, 0.05, 0.05], [4.72, 1.66, s * 1.28], p.dark, 0),
      k.fine &&
        sign(k, DOOR, p.second)
          .turn(0, s > 0 ? 0 : 180, 0)
          .at(5.16, 1.56, s * 1.262),
      box(k, [0.06, 0.62, 0.26], [6, 2.32, s * 1.52], p.dark, 0.04),
      k.fine && pipe([5.8, 2.72, s * 1.22], [6, 2.66, s * 1.52], 0.025, p.dark, 4),
      k.fine && pipe([5.9, 1.9, s * 1.24], [6, 2.02, s * 1.52], 0.025, p.dark, 4),
      box(k, [0.5, 0.18, 0.12], [4.4, 0.62, s * 1.18], p.dark, 0.02),
    ]),
    beam([5.965, 1.94, 0], [5.72, 2.76, 0], [0, 0, 1], { wide: 0.04, deep: 2.16, paint: p.glass }),
    k.fine &&
      joined(
        ...[-0.55, 0.35].map((z) =>
          pipe([5.995, 1.96, z], [5.86, 2.42, z + 0.42], 0.018, p.dark, 4),
        ),
      ),
    box(k, [0.16, 0.46, 2.5], [6.02, 0.72, 0], p.first, 0.05),
    box(k, [0.05, 0.3, 1.36], [6.05, 1.36, 0], p.dark, 0.02),
    k.fine &&
      joined(
        ...[0, 1, 2].map((n) => box(k, [0.03, 0.03, 1.3], [6.08, 1.27 + n * 0.09, 0], p.steel, 0)),
      ),
    k.fine && sign(k, BADGE, p.second).turn(0, 90, 0).at(6.035, 1.68, 0),
    k.fine && k.plate(PLATE).turn(0, 90, 0).at(6.108, 0.62, 0),
    lampPair(k, [0.44, 0.2], [6.1, 0.82, 0.92], p.head, p.dark),
    lampPair(k, [0.16, 0.2], [6.09, 0.82, 1.2], p.amber, p.dark),
    box(k, [0.5, 0.1, 2.3], [5.58, 3.02, 0], p.first, 0.03),
    ...SIDES.map((s) => beacon(k, 0.17, p.lamp, p.dark).at(4.5, 3.06, s * 0.82)),
    k.fine && box(k, [0.24, 0.16, 1.1], [4.5, 3.1, 0], p.dark, 0.03),
    box(k, [0.1, 0.1, 2.2], [5.92, 2.9, 0], p.amber, 0.02),
  );
}

function deck(k: Kit, p: TruckPaints): Piece {
  return joined(
    box(k, [8.7, 0.12, 2.5], [-0.6, 1.36, 0], p.steel, 0.02),
    ...SIDES.map((s) => box(k, [8.7, 0.34, 0.06], [-0.6, 1.24, s * 1.25], p.first, 0.02)),
    ...SIDES.map((s) =>
      sign(k, FIRM, p.first)
        .grow(0.52)
        .turn(0, s > 0 ? 0 : 180, 0)
        .at(-1.6, 1.25, s * 1.285),
    ),
    box(k, [1.3, 1.3, 1.5], [2.75, 1.95, 0], p.first, 0.1),
    k.rod([2.75, 2.5, 0], [2.75, 2.78, 0], 0.62, p.dark, 18),
    box(k, [2.6, 0.5, 0.7], [0.4, 1.68, -0.8], p.second, 0.08),
    box(k, [1.7, 0.7, 0.62], [0.2, 1.78, 0.86], p.first, 0.08),
    k.rod([-3.4, 1.8, 0.34], [1.2, 1.8, 0.34], 0.17, p.steel, 10),
    k.rod([-3.4, 1.8, -0.24], [1.2, 1.8, -0.24], 0.17, p.steel, 10),
    k.tube(
      [
        [-4.7, 1.5, -0.7],
        [-3.8, 1.5, -1.02],
        [0.9, 1.5, -1.12],
        [1.9, 1.7, -0.9],
        [2.3, 2.6, -0.3],
      ],
      0.085,
      p.steel,
      { sides: 7 },
    ),
    k.fine &&
      rail(
        [
          [-3.4, 1.42, 1.18],
          [-2.2, 1.42, 1.18],
          [-1, 1.42, 1.18],
        ],
        0.8,
        p.steel,
        0.022,
      ),
    ...SIDES.flatMap((s) => [
      beam([-4.05, 1.42, s * 0.74], [-4.05, 2.62, s * 0.36], [1, 0, 0], {
        wide: 0.14,
        deep: 0.12,
        paint: p.first,
      }),
      box(k, [0.5, 0.42, 0.06], [-4.05, 2.82, s * 0.36], p.first, 0.01),
      k.fine && pipe([-3.4, 1.42, s * 0.6], [-4.05, 2.3, s * 0.44], 0.035, p.steel, 5),
    ]),
    box(k, [0.4, 0.14, 0.8], [-4.05, 2.68, 0], p.dark, 0.03),
    k.fine && ladder([-1.4, 0.5, 1.3], [-1.4, 1.42, 1.3], 0.2, 3, p.steel).turn(0, 0, 0),
    k.fine && k.plate(WARN).turn(0, 0, 0).at(1.9, 1.6, 1.29).grow(1),
  );
}

function hopper(k: Kit, p: TruckPaints): Piece {
  const ring = (y: number, x: number, z: number): V3[] => [
    [x, y, z],
    [-x, y, z],
    [-x, y, -z],
    [x, y, -z],
  ];
  const slurry = k.paint({ color: 0x8d8c86, rough: 0.35 });
  return joined(
    k
      .loft([ring(0.72, 0.36, 0.42), ring(1.1, 0.56, 0.72), ring(1.56, 0.74, 1.06)], p.first, {
        smooth: 10,
      })
      .at(-5.45, 0, 0),
    box(k, [1.36, 0.04, 1.96], [-5.45, 1.57, 0], slurry, 0),
    k.fine &&
      joined(
        ...[-0.75, -0.45, -0.15, 0.15, 0.45, 0.75].map((z) =>
          pipe([-6.12, 1.6, z], [-4.78, 1.6, z], 0.025, p.steel, 4),
        ),
      ),
    box(k, [0.1, 0.16, 2.3], [-6.2, 1.56, 0], p.first, 0.03),
    box(k, [0.14, 0.3, 2.42], [-6.18, 0.72, 0], p.frame, 0.03),
    k.plate(stripes(2.36, 0.26)).turn(0, -90, 0).at(-6.262, 0.72, 0),
    lampPair(k, [0.42, 0.14], [-6.24, 1.02, 0.98], p.tail, p.dark),
    k.fine && k.plate(PLATE).turn(0, -90, 0).at(-6.27, 1.02, 0),
    ...SIDES.map((s) => box(k, [0.5, 0.06, 0.06], [-5.94, 0.72, s * 1.06], p.frame, 0)),
    ...SIDES.map((s) => beacon(k, 0.13, p.lamp, p.dark).at(-4.6, 1.5, s * 1.08)),
  );
}

function arm(k: Kit, p: TruckPaints, n: number): Piece {
  const { long, deep, wide, way } = BOOM[n]!;
  const last = n === BOOM.length - 1;
  const tip = deep * 0.7;
  const outline: P2[] = [
    [-0.34, -deep * 0.42],
    [0.7, -deep * 0.62],
    [long * 0.3, -deep * 0.56],
    [long + 0.2, -tip * 0.4],
    [long + 0.2, tip * 0.4],
    [long * 0.3, deep * 0.5],
    [-0.34, deep * 0.42],
  ];
  const line = outline.map(([x, y]): P2 => [x * way, y]);
  const pipeZ = wide / 2 + 0.13;
  const clamps = Array.from({ length: 5 }, (_, i) => ((i + 0.5) / 5) * long * way);
  return joined(
    k.prism(way > 0 ? line : line.toReversed(), wide, p.first, { bevel: 0.02 }),
    k.rod([0, 0, -wide * 0.72], [0, 0, wide * 0.72], deep * 0.42, p.dark, 12),
    k.rod([0.15 * way, 0, pipeZ], [(long - 0.1) * way, 0, pipeZ], 0.085, p.steel, 8),
    ...(k.fine
      ? clamps.map((x) => box(k, [0.12, 0.24, 0.24], [x, 0, wide / 2 + 0.06], p.dark, 0.02))
      : []),
    !last && k.rod([1.1 * way, deep * 0.72, 0], [3.4 * way, deep * 0.62, 0], 0.13, p.dark, 10),
    !last && k.rod([3.4 * way, deep * 0.62, 0], [4.5 * way, deep * 0.5, 0], 0.075, p.steel, 8),
    last && beacon(k, 0.15, p.lamp, p.dark).at((long - 0.4) * way, tip * 0.5, 0),
    !last && knuckle(k, p, n),
    n === 0 &&
      sign(k, FIRM, p.first)
        .grow(0.66)
        .turn(0, 180, 0)
        .at(-long * 0.44, -0.02, -wide / 2 - 0.014),
  );
}

function knuckle(k: Kit, p: TruckPaints, n: number): Piece {
  const [{ long, wide, way, from, deep }, next] = [BOOM[n]!, BOOM[n + 1]!];
  const up = next.from[1] - from[1];
  const cheek: P2[] = [
    [long - 1.05, -deep * 0.34],
    [long + 0.2, -deep * 0.3],
    [long + 0.27, up],
    [long + 0.16, up + 0.2],
    [long - 0.16, up + 0.2],
    [long - 1.05, deep * 0.36],
  ];
  const line = cheek.map(([x, y]): P2 => [x * way, y]);
  const half = wide / 2 + 0.03;
  return joined(
    ...SIDES.map((s) =>
      k
        .prism(way > 0 ? line : line.toReversed(), 0.06, p.first, { bevel: 0.01 })
        .at(0, 0, s * half),
    ),
    k.rod([long * way, up, -half - 0.09], [long * way, up, half + 0.09], 0.11, p.steel, 10),
    k.rod(
      [(long - 0.86) * way, 0, -half - 0.05],
      [(long - 0.86) * way, 0, half + 0.05],
      0.07,
      p.steel,
      8,
    ),
  );
}

function outrigger(k: Kit, p: TruckPaints, s: 1 | -1): Piece {
  return joined(
    box(k, [0.3, 0.3, 1.5], [0, 0, -s * 0.72], p.first, 0.03),
    box(k, [0.34, 0.9, 0.34], [0, -0.06, s * 0.08], p.first, 0.03),
    k
      .plate(stripes(0.3, 0.8))
      .turn(0, s > 0 ? 0 : 180, 0)
      .at(0, -0.06, s * 0.258),
  );
}

const draft: Draft = (k) => {
  const b = new Blueprint("pump", k);
  b.wear = 0.4;
  b.shading = { rounds: 0, far: 0.8, rays: 24 };
  const p = truckPaints(k);
  b.put("root", chassis(k, p), cab(k, p), deck(k, p), hopper(k, p));
  const tyre = { radius: HIGH, wide: 0.32, rim: 0.56 };
  AXLES.steer.forEach((x, n) => {
    for (const s of SIDES) {
      const name = `steer${n}${s > 0 ? "R" : "L"}`;
      b.joint(name, "root", [x, HIGH, s * 1.04]);
      b.put(name, wheel(k, p, tyre));
    }
  });
  AXLES.drive.forEach((x, n) => {
    b.joint(`drive${n}`, "root", [x, HIGH, 0]);
    for (const s of SIDES)
      b.put(
        `drive${n}`,
        wheel(k, p, tyre).at(0, 0, s * 1.08),
        k.fine && wheel(k, p, tyre).at(0, 0, s * 0.74),
      );
  });
  b.joint("slew", "root", [2.75, 2.78, 0]);
  b.put(
    "slew",
    k.rod([0, 0, 0], [0, 0.16, 0], 0.54, p.dark, 18),
    ...SIDES.map((s) => box(k, [0.7, 0.62, 0.1], [0, 0.32, s * 0.36], p.first, 0.03)),
  );
  BOOM.forEach(({ name, from }, n) => {
    b.joint(name, n ? BOOM[n - 1]!.name : "slew", from);
    b.put(name, arm(k, p, n));
  });
  const last = BOOM.at(-1)!;
  const tip: V3 = [last.from[0] + last.long, last.from[1], 0];
  b.joint("hose", last.name, tip);
  b.put(
    "hose",
    k.tube(
      [
        [-0.14, 0, 0.24],
        [0.3, 0, 0.2],
        [0.44, -0.06, -0.14],
        [0.5, -0.4, -0.36],
        [0.5, -3.2, -0.38],
      ],
      0.11,
      p.dark,
      { sides: 8 },
    ),
    k.rod([0.5, -3.3, -0.38], [0.5, -3, -0.38], 0.13, p.steel, 8),
  );
  b.spot("nozzle", "hose", [0.5, -3.3, -0.38]);
  for (const [name, x, y] of [
    ["legF", 3.55, 1.2],
    ["legB", -4.35, 1.16],
  ] as const)
    for (const s of SIDES) {
      const own = name + (s > 0 ? "R" : "L");
      b.joint(own, "root", [x, y, s * 1.12]);
      b.put(own, outrigger(k, p, s));
      b.joint(`${own}foot`, own, [0, -0.3, s * 0.08]);
      b.put(
        `${own}foot`,
        k.rod([0, 0, 0], [0, 0.5, 0], 0.09, p.steel, 8),
        box(k, [0.5, 0.08, 0.5], [0, -0.04, 0], p.dark, 0.02),
      );
    }
  return b;
};

export default draft;

import { Blueprint, joined, Piece } from "#/forge/index.ts";
import type { Draft, Kit, P2, V3 } from "#/forge/index.ts";
import type { Label } from "#/label/index.ts";
import { beacon } from "./gear/radio.ts";
import { sign, stripes, words } from "./gear/signs.ts";
import { beam, pipe } from "./gear/steel.ts";
import { box, heap, ladder, lampPair, lump, rail, truckPaints, wheel } from "./gear/truck.ts";
import type { TruckPaints } from "./gear/truck.ts";

const AXLES = { front: 2.6, rear: -1.9, high: 1.06 } as const;
const HINGE: V3 = [-2.95, 2.1, 0];
const SIDES = [1, -1] as const;

const NUMBER = words("17", { wide: 1.7, high: 1.25, ink: "#f4f1e6", letters: "latin" });
const FIRM = words("大汐建設", { wide: 4.4, high: 1.05, ink: "#f4f1e6" });
const BADGE = words("OSHIO", { wide: 1.6, high: 0.32, ink: "#f4f1e6", letters: "latin" });
const KEEP = words("後退注意", {
  wide: 2.2,
  high: 0.5,
  size: 0.36,
  ink: "#fbf4e4",
  fill: "#c9281c",
});
const DOOR: Label = {
  wide: 1.2,
  high: 0.72,
  fine: 80,
  marks: [
    { text: "大汐建設", at: [0.6, 0.2], size: 0.26, fill: "#22303a", weight: 900 },
    { text: "OD-17", at: [0.6, 0.52], size: 0.28, fill: "#22303a", letters: "latin" },
  ],
};
function chassis(k: Kit, p: TruckPaints): Piece {
  const { high: y, front, rear } = AXLES;
  return joined(
    ...SIDES.flatMap((s) => [
      box(k, [7.1, 0.5, 0.3], [0.55, 1.72, s * 0.66], p.frame),
      box(k, [1.5, 0.34, 0.2], [rear + 0.7, 1.2, s * 0.66], p.frame),
      k.rod([front, y - 0.1, s * 1.18], [front - 0.12, 2.36, s * 1.1], 0.17, p.steel, 10),
      k.fine && k.rod([front, 1.5, s * 1.18], [front - 0.1, 2.4, s * 1.1], 0.23, p.frame, 10),
      k.fine && k.rod([rear - 0.7, y, s * 0.9], [rear - 0.95, 2, s * 0.7], 0.13, p.steel, 8),
      box(k, [0.06, 0.78, 0.92], [rear - 1.42, 1.02, s * 1.58], p.dark, 0),
    ]),
    k.rod([front, y, -1.35], [front, y, 1.35], 0.2, p.frame, 8),
    k.rod([rear, y, -1.3], [rear, y, 1.3], 0.42, p.frame, 12),
    k
      .turn(
        [
          [0, -0.5],
          [0.5, -0.42],
          [0.66, 0],
          [0.5, 0.42],
          [0, 0.5],
        ],
        p.frame,
        { sides: 12 },
      )
      .turn(90, 0, 0)
      .at(rear, y, 0),
    ...[-2.8, 0.1, 3.1].map((x) => box(k, [0.34, 0.34, 1.4], [x, 1.72, 0], p.frame)),
    box(k, [1.5, 0.9, 0.7], [0.35, 1.42, -1.72], p.second, 0.1),
    box(k, [0.9, 0.12, 0.74], [0.35, 1.93, -1.72], p.dark, 0),
    k.rod([-0.4, 1.4, 1.72], [1.1, 1.4, 1.72], 0.46, p.second, 14),
    k.fine &&
      joined(
        ...[-0.2, 0.9].map((x) =>
          k.rod([x - 0.04, 1.4, 1.72], [x + 0.04, 1.4, 1.72], 0.48, p.steel, 14),
        ),
      ),
    ...[-0.5, 0.5].map((z) =>
      k.rod([-0.3, 1.5, z * 1.7], [-1.5, 2.45, z * 1.5], 0.17, p.steel, 10),
    ),
  );
}

function nose(k: Kit, p: TruckPaints): Piece {
  const slats = k.fine
    ? Array.from({ length: 9 }, (_, n) =>
        box(k, [0.05, 0.05, 1.86], [4.34, 1.16 + n * 0.135, 0], p.steel, 0),
      )
    : [];
  return joined(
    box(k, [1.1, 1.44, 2.1], [3.74, 1.66, 0], p.frame, 0.08),
    box(k, [0.06, 1.24, 1.9], [4.3, 1.7, 0], p.dark, 0),
    ...slats,
    box(k, [0.5, 0.5, 4.2], [4.44, 0.98, 0], p.second, 0.09),
    ...SIDES.map((s) => box(k, [0.44, 0.94, 0.98], [4.38, 1.72, s * 1.58], p.second, 0.09)),
    lampPair(k, [0.52, 0.26], [4.63, 1.86, 1.62], p.head, p.dark),
    lampPair(k, [0.4, 0.14], [4.63, 1.5, 1.62], p.amber, p.dark),
    k.plate(stripes(4.1, 0.36)).turn(0, 90, 0).at(4.705, 0.98, 0),
    k.fine && sign(k, BADGE, p.first).turn(0, 90, 0).at(4.395, 2.24, 0),
    box(k, [0.08, 0.36, 1.7], [4.35, 2.24, 0], p.first, 0.02),
    box(k, [3.1, 0.14, 4.36], [2.74, 2.5, 0], p.second, 0.04),
    box(k, [0.12, 0.34, 4.36], [4.24, 2.42, 0], p.first, 0.03),
    ...SIDES.flatMap((s) => [
      box(k, [2.5, 0.42, 0.1], [2.6, 2.34, s * 2.13], p.first, 0.02),
      box(k, [0.1, 0.6, 0.86], [1.3, 2.2, s * 1.7], p.dark, 0),
    ]),
    k.fine && ladder([4.78, 0.5, 1.95], [4.42, 2.56, 1.95], 0.26, 6, p.steel),
    k.fine && ladder([4.78, 0.5, -1.95], [4.42, 2.56, -1.95], 0.26, 6, p.steel),
    k.fine &&
      rail(
        [
          [4.2, 2.57, -1.6],
          [4.2, 2.57, -0.5],
          [4.2, 2.57, 0.5],
          [4.2, 2.57, 1.6],
        ],
        0.95,
        p.steel,
      ),
    k.fine &&
      rail(
        [
          [4.05, 2.57, 2.1],
          [2.9, 2.57, 2.1],
          [1.6, 2.57, 2.1],
        ],
        0.95,
        p.steel,
      ),
  );
}

function cab(k: Kit, p: TruckPaints): Piece {
  const [x, z] = [2.42, -1.2];
  const outline: P2[] = [
    [-0.86, 0],
    [0.78, 0],
    [0.98, 0.72],
    [0.78, 1.52],
    [-0.86, 1.52],
  ];
  const pane = (from: P2, to: P2, side: 1 | -1): Piece =>
    box(
      k,
      [to[0] - from[0], to[1] - from[1], 0.05],
      [x + (from[0] + to[0]) / 2, 2.57 + (from[1] + to[1]) / 2, z + side * 0.87],
      p.glass,
      0.02,
    );
  const front = (low: P2, high: P2): Piece =>
    beam(
      [x + low[0] + 0.03, 2.57 + low[1], z],
      [x + high[0] + 0.03, 2.57 + high[1], z],
      [0, 0, 1],
      { wide: 0.05, deep: 1.52, paint: p.glass },
    );
  return joined(
    k.prism(outline, 1.7, p.second, { bevel: 0.06 }).at(x, 2.57, z),
    pane([-0.66, 0.74], [-0.04, 1.36], -1),
    pane([0.06, 0.74], [0.72, 1.36], -1),
    pane([-0.66, 0.74], [-0.04, 1.36], 1),
    pane([0.06, 0.74], [0.72, 1.36], 1),
    front([0.965, 0.8], [0.82, 1.38]),
    box(k, [0.05, 0.6, 1.3], [x - 0.87, 3.62, z], p.glass, 0.02),
    box(k, [2.06, 0.12, 1.86], [x + 0.02, 4.13, z], p.first, 0.04),
    k.fine &&
      k
        .plate(DOOR)
        .turn(0, 180, 0)
        .at(x - 0.02, 2.96, z - 0.862),
    k.fine && box(k, [0.05, 0.05, 1.3], [x + 1.08, 3.5, z + 0.2], p.dark, 0),
    k.fine && pipe([x + 0.9, 3.9, z - 0.9], [x + 1.25, 3.95, z - 1.12], 0.03, p.dark, 4),
    k.fine && box(k, [0.06, 0.5, 0.3], [x + 1.25, 3.72, z - 1.14], p.dark, 0.02),
    k.fine && pipe([4, 3.3, 2], [4.2, 3.5, 2.2], 0.03, p.dark, 4),
    k.fine && box(k, [0.06, 0.46, 0.3], [4.2, 3.62, 2.24], p.dark, 0.02),
  );
}

function deckGear(k: Kit, p: TruckPaints): Piece {
  const can = (x: number, z: number) =>
    joined(
      k.rod([x, 2.6, z], [x, 3.4, z], 0.29, p.steel, 14),
      k.rod([x, 3.4, z], [x, 3.52, z], 0.34, p.dark, 14),
      k.fine && k.rod([x, 2.96, z], [x, 3, z], 0.31, p.dark, 14),
    );
  return joined(
    can(3.55, 0.75),
    can(3.55, 1.45),
    box(k, [1.2, 1.1, 1.1], [2.2, 3.12, 1.42], p.second, 0.06),
    k.fine && box(k, [0.9, 0.06, 0.8], [2.2, 3.69, 1.42], p.dark, 0),
    k.fine &&
      joined(
        ...[0, 1, 2, 3].map((n) =>
          box(k, [0.9, 0.05, 0.04], [2.2, 2.86 + n * 0.17, 1.99], p.dark, 0),
        ),
      ),
    k.tube(
      [
        [3.1, 2.6, 0.3],
        [3.1, 3.5, 0.3],
        [2.9, 3.85, 0.3],
      ],
      0.11,
      p.steel,
      { sides: 8 },
    ),
    k.fine && box(k, [0.5, 0.6, 0.5], [1.55, 2.86, 0.5], p.frame, 0.04),
  );
}

function bed(k: Kit, p: TruckPaints): Piece {
  const outline: P2[] = [
    [-4.95, 3.02],
    [-3.6, 2.46],
    [-2.6, 2.2],
    [0.72, 2.02],
    [1.24, 2.66],
    [1.34, 4.2],
    [-4.55, 3.86],
  ];
  const [half, thick] = [2.08, 0.14];
  const plate = (a: P2, b: P2, wide: number, paint: number, deep = thick) =>
    beam([a[0], a[1], 0], [b[0], b[1], 0], [0, 0, 1], { wide: deep, deep: wide, paint });
  const ribs = [-3.85, -2.85, -1.85, -0.85, 0.15].map((x) => {
    const s = (x + 4.95) / 6.3;
    const [low, high] = [x < -2.6 ? 2.5 : 2.22, 3.86 + s * 0.34];
    return SIDES.map((side) =>
      box(k, [0.2, high - low, 0.17], [x, (low + high) / 2, side * (half + 0.13)], p.first, 0.03),
    );
  });
  return joined(
    ...SIDES.flatMap((s) => [
      k.prism(outline, thick, p.first, { bevel: 0.03 }).at(0, 0, s * half),
      beam([-4.62, 3.92, s * (half + 0.06)], [1.4, 4.26, s * (half + 0.06)], [0, 1, 0], {
        wide: 0.34,
        deep: 0.22,
        paint: p.first,
      }),
      beam([-3.7, 2.44, s * (half + 0.1)], [0.8, 2.1, s * (half + 0.1)], [0, 1, 0], {
        wide: 0.26,
        deep: 0.24,
        paint: p.first,
      }),
      box(k, [4.9, 0.3, 0.32], [-0.9, 1.98, s * 0.66], p.frame, 0.03),
    ]),
    ...ribs.flat(),
    plate([-4.95, 3.02], [-2.6, 2.18], half * 2, p.steel),
    plate([-2.6, 2.18], [0.75, 2.02], half * 2, p.steel),
    plate([0.72, 2.02], [1.26, 2.7], half * 2, p.first),
    plate([1.24, 2.66], [1.38, 4.26], half * 2, p.first),
    ...[-1.3, -0.45, 0.45, 1.3].map((z) =>
      box(k, [0.16, 1.5, 0.18], [1.46, 3.4, z], p.first, 0.03),
    ),
    beam([1.34, 4.3, 0], [4.3, 4.42, 0], [0, 0, 1], {
      wide: 0.12,
      deep: half * 2 + 0.16,
      paint: p.first,
    }),
    ...SIDES.map((s) =>
      beam([1.4, 4.38, s * (half + 0.02)], [4.3, 4.5, s * (half + 0.02)], [0, 1, 0], {
        wide: 0.14,
        deep: 0.3,
        paint: p.first,
      }),
    ),
    box(k, [0.16, 0.36, half * 2 + 0.2], [4.34, 4.44, 0], p.first, 0.03),
    k.plate(stripes(4, 0.28)).turn(0, 90, 0).at(4.425, 4.44, 0),
    ...SIDES.map((s) => beacon(k, 0.24, p.lamp, p.dark).at(3.95, 4.55, s * 1.72)),
    ...SIDES.map((s) => box(k, [0.16, 0.2, 0.4], [-4.6, 4, s * 1.86], p.lamp, 0.03)),
    lampPair(k, [0.44, 0.16], [4.44, 4.18, 1.3], p.head, p.dark),
    sign(k, NUMBER, p.first).turn(-90, 0, 0).turn(0, -90, 0).turn(0, 0, 2.3).at(2.8, 4.44, 0),
    ...SIDES.map((s) =>
      sign(k, FIRM, p.first)
        .turn(0, s > 0 ? 0 : 180, 0)
        .turn(0, 0, s > 0 ? 3.2 : -3.2)
        .at(-1.85, 3.2, s * (half + 0.222)),
    ),
  );
}

function tail(k: Kit, p: TruckPaints): Piece {
  return joined(
    box(k, [0.24, 0.3, 2.3], [-3.2, 1.62, 0], p.frame, 0.04),
    lampPair(k, [0.5, 0.18], [-3.34, 1.66, 0.86], p.tail, p.dark),
    k.fine && k.plate(KEEP).turn(0, -90, 0).at(-3.35, 1.98, 0),
  );
}

const draft: Draft = (k) => {
  const b = new Blueprint("dump", k);
  b.wear = 0.62;
  b.shading = { rounds: 0, far: 0.9, rays: 24 };
  const p = truckPaints(k);
  const earth = k.paint({ color: 0x7a5636, rough: 0.98 });
  const stone = k.paint({ color: 0x8c7a62, rough: 0.95 });
  b.put("root", chassis(k, p), nose(k, p), cab(k, p), deckGear(k, p), tail(k, p));
  b.joint("bed", "root", HINGE);
  b.put("bed", bed(k, p).at(-HINGE[0], -HINGE[1], -HINGE[2]));
  b.joint("load", "bed", [-1.7, 2.5, 0]);
  b.put(
    "load",
    heap(k, [5.4, 2.05, 3.96], earth, 3).at(0.05, 0.42, 0),
    ...(k.fine
      ? ([
          [-1.4, 1.75, 0.9, 0.42],
          [0.5, 2.28, -0.7, 0.5],
          [1.3, 1.9, 0.8, 0.36],
          [-0.4, 2.34, 0.4, 0.34],
          [-1.9, 1.2, -1, 0.46],
          [1.9, 1.32, -1.1, 0.4],
          [0.2, 1.86, 1.4, 0.3],
        ] as const)
      : []
    ).map(([x, y, z, r], n) => lump(k, r, stone, n + 2).at(x, y, z)),
  );
  const tyre = { radius: 1.06, wide: 0.72, lugs: 20 };
  for (const s of SIDES) {
    const own = s > 0 ? "R" : "L";
    b.joint(`front${own}`, "root", [AXLES.front, AXLES.high, s * 1.76]);
    b.put(`front${own}`, wheel(k, p, tyre));
    b.joint(`rear${own}`, "root", [AXLES.rear, AXLES.high, s * 1.68]);
    b.put(
      `rear${own}`,
      wheel(k, p, tyre).at(0, 0, 0.4),
      wheel(k, p, { ...tyre, lugs: k.fine ? 20 : 0 }).at(0, 0, -0.4),
    );
  }
  b.spot("lip", "bed", [-2.1, 1.2, 0]);
  return b;
};

export default draft;

import { Vector3 } from "three";
import { joined, Piece } from "#/forge/index.ts";
import type { Kit, P2, V3 } from "#/forge/index.ts";
import type { Mark } from "#/label/index.ts";
import { bogie } from "./bogie.ts";
import { roofNumber, sideSign } from "./marks.ts";
import { railPaints } from "./paints.ts";
import { tailLamp } from "./trophies.ts";

type Station = readonly [x: number, wide: number, top: number];
type Strip = readonly [from: number, to: number];

const TOP = 2.2;
const LOW = -1.75;
const RAIL = -2.4;
const END = 9.5;
const LEAN = 12.4;
const SIDE: readonly P2[] = [
  [1.52, LOW],
  [1.98, -1.35],
  [2.14, -0.5],
  [2.12, 0.14],
  [1.9, 1.14],
  [1.46, 1.76],
  [0.76, 2.1],
  [0, TOP],
];
const RING: readonly P2[] = [
  ...SIDE,
  ...SIDE.slice(0, -1)
    .toReversed()
    .map(([z, y]): P2 => [-z, y]),
];
const NOSE: readonly Station[] = [
  [3.2, 1, TOP],
  [4.6, 0.99, 2],
  [5.9, 0.965, 1.54],
  [7.1, 0.9, 0.9],
  [8.1, 0.78, 0.3],
  [8.9, 0.6, -0.18],
  [9.45, 0.36, -0.58],
  [9.75, 0.12, -0.92],
];
const SKIRT: Strip = [0, 1];
const HULL: Strip = [1, 2];
const BELT: Strip = [2, 3];
const GLAZED: Strip = [3, 4];
const CROWN: Strip = [4, 10];

const section = ([x, wide, top]: Station, out: number): Vector3[] =>
  RING.map(
    ([z, y]) => new Vector3(x, LOW + ((y - LOW) / (TOP - LOW)) * (top - LOW), z * wide * (1 + out)),
  );

interface Patch {
  car: readonly Station[];
  from?: number;
  to?: number;
  strip: Strip;
  paint: number;
  out?: number;
}

function skin({ car, from = -99, to = 99, strip, paint, out = 0 }: Patch): Piece {
  const p = new Piece();
  const grid = car.map((each) => section(each, out));
  const cell = (n: number, i: number) =>
    grid[Math.min(car.length - 1, Math.max(0, n))]![Math.min(RING.length - 1, Math.max(0, i))]!;
  const outOf = (n: number, i: number) =>
    new Vector3()
      .subVectors(cell(n + 1, i), cell(n - 1, i))
      .cross(new Vector3().subVectors(cell(n, i + 1), cell(n, i - 1)))
      .normalize();
  const spot = (n: number, i: number) =>
    p.point(cell(n, i).toArray(), outOf(n, i).toArray(), paint);
  for (let n = 0; n < car.length - 1; n++) {
    if (car[n]![0] < from || car[n + 1]![0] > to) continue;
    for (let i = strip[0]; i < strip[1]; i++) {
      const facing = outOf(n, i)
        .add(outOf(n + 1, i + 1))
        .normalize();
      p.quad(spot(n, i), spot(n, i + 1), spot(n + 1, i + 1), spot(n + 1, i), facing.toArray());
    }
  }
  return p;
}

const both = (piece: Piece): Piece => joined(piece, piece.copy().flip("z"));

const SEATS: readonly Mark[] = [
  { rect: [0, 0, 1.55, 0.76], fill: "#cdb98e" },
  { rect: [0, 0, 1.55, 0.07], fill: "#fff6dc" },
  { rect: [0, 0.13, 1.55, 0.09], fill: "#86704d" },
  ...[0.16, 0.86].flatMap((x): Mark[] => [
    { rect: [x, 0.32, 0.46, 0.44], fill: "#7a2230" },
    { rect: [x + 0.03, 0.32, 0.4, 0.15], fill: "#f4f0e4" },
  ]),
  { rect: [0, 0.07, 0.1, 0.69], fill: "#a8803e" },
  { rect: [1.45, 0.07, 0.1, 0.69], fill: "#a8803e" },
];

function glazing(k: Kit, from: number, count: number): Piece | null {
  if (!k.fine) return null;
  const { pane } = railPaints(k);
  const one = k
    .stamp(k.panel(1.55, 0.76, pane), { wide: 1.55, high: 0.76, marks: SEATS, fine: 72 })
    .turn(-LEAN, 0, 0);
  const row = Array.from({ length: count }, (_, n) => one.copy().at(from + n * 2.15, 0.64, 2.035));
  return joined(
    ...row,
    ...row.map((each) =>
      each
        .copy()
        .turn(0, 180, 0)
        .at(from * 2 + (count - 1) * 2.15, 0, 0),
    ),
  );
}

function doorway(k: Kit, x: number): Piece | null {
  if (!k.fine) return null;
  const p = railPaints(k);
  const span = (half: number, paint: number, out: number) =>
    skin({
      car: [
        [x - half, 1, TOP],
        [x + half, 1, TOP],
      ],
      strip: [1, 4],
      paint,
      out,
    });
  return both(
    joined(
      span(0.6, p.trim, 0.004),
      span(0.54, p.first, 0.009),
      k.panel(0.44, 0.7, p.glass).turn(-LEAN, 0, 0).at(x, 0.62, 2.045),
    ),
  );
}

function titled(k: Kit, text: string, x: number): Piece | null {
  if (!k.fine) return null;
  const [wide, high] = [3.4, 0.5];
  const own = k.stamp(k.panel(wide, high, railPaints(k).second), {
    wide,
    high,
    marks: [
      { text, at: [wide / 2, high * 0.53], size: 0.42, fill: "#1b2226", weight: 900, wide: 1.1 },
    ],
    fine: 64,
  });
  return joined(own.copy().at(x, -0.18, 2.16), own.turn(0, 180, 0).at(x, -0.18, -2.16));
}

function fairing(k: Kit): Piece {
  const p = railPaints(k);
  const hump = (x: number, high: number): V3[] => [
    [x, 0, 0.98],
    [x, high, 0.72],
    [x, high, -0.72],
    [x, 0, -0.98],
  ];
  const shape = [hump(-2, 0.02), hump(-1.5, 0.36), hump(1.5, 0.36), hump(2, 0.02)];
  return joined(
    k.loft(shape, p.second, { closed: false, caps: false, smooth: 10 }),
    ...[-0.75, 0.75].map((x) => k.fine && k.panel(1.1, 1, p.vent).turn(-90, 0, 0).at(x, 0.375, 0)),
    ...[-0.95, -0.55, 0.55, 0.95].map(
      (x) => k.fine && k.block(0.07, 0.05, 1.04, p.cooler, 0, 0).at(x, 0.39, 0),
    ),
  );
}

function chassis(k: Kit): Piece {
  const p = railPaints(k);
  return joined(
    k.block(7, 0.6, 2.7, p.frame, 0, 0).at(0, -1.98, 0),
    k
      .panel(END * 2, 3, p.grime)
      .turn(90, 0, 0)
      .at(0, LOW + 0.04, 0),
    ...[-6.7, 6.4].map((x) => bogie(k).grow(0.86).at(x, RAIL, 0)),
  );
}

function bulkhead(k: Kit, x: number): Piece {
  const p = railPaints(k);
  const outline = SIDE.map(([z, y]): P2 => [z, y]);
  const whole = [
    ...outline,
    ...outline
      .slice(0, -1)
      .toReversed()
      .map(([z, y]): P2 => [-z, y]),
  ];
  return joined(
    k.prism(whole, 0.08, p.trim, { bevel: 0, wear: 0 }).turn(0, 90, 0).at(x, 0, 0),
    k.block(0.46, 3.1, 1.7, p.rubber, 0, 0).at(x + Math.sign(x) * 0.22, 0.1, 0),
  );
}

function tailSign(k: Kit, title: string): Piece {
  const lit = k.paint({ color: 0xffffff, rough: 0.5, glow: 0.8 });
  const wide = 1.34;
  const disc = k
    .turn(
      [
        [wide / 2, 0],
        [0, 0],
      ],
      lit,
      { sides: 20 },
    )
    .turn(90, 0, 0);
  const marks: Mark[] = [
    { disc: [wide / 2, wide / 2, wide / 2], fill: "#1c4f7c" },
    { disc: [wide / 2, wide / 2, wide / 2 - 0.05], fill: "#f7f3e6" },
    { rect: [0.1, 0.47, wide - 0.2, 0.42], fill: "#b7262b" },
    { text: "特急", at: [wide / 2, 0.31], size: 0.24, fill: "#1b2226", weight: 900 },
    { text: title, at: [wide / 2, 0.69], size: 0.36, fill: "#ffffff", weight: 900 },
  ];
  return k.stamp(disc, { wide, high: wide, marks, fine: 100 }).turn(0, -90, 0);
}

const TITLE = "つむじ";
const ROOF = { top: TOP, sag: 0.173, high: 2, size: 1.55 };

function stern(k: Kit): Piece {
  return joined(
    bulkhead(k, -END),
    ...[-1, 1].map((s) =>
      tailLamp(k)
        .grow(0.86)
        .at(-END - 0.1, -0.5, s * 1.38),
    ),
    k.fine && tailSign(k, TITLE).at(-END - 0.47, 0.5, 0),
  );
}

export function expressCoach(k: Kit): Piece {
  const p = railPaints(k);
  const car: readonly Station[] = [
    [-END, 1, TOP],
    [END, 1, TOP],
  ];
  return joined(
    both(skin({ car, strip: SKIRT, paint: p.trim })),
    both(skin({ car, strip: HULL, paint: p.first })),
    both(skin({ car, strip: BELT, paint: p.second })),
    both(skin({ car, strip: GLAZED, paint: p.glass })),
    skin({ car, strip: CROWN, paint: p.first }),
    glazing(k, -6.45, 7),
    doorway(k, 8.3),
    doorway(k, -8.3),
    titled(k, "指定席", -4.3),
    titled(k, `特急 ${TITLE}`, 4.3),
    ...[-5.2, 5.2].map((x) => fairing(k).at(x, TOP - 0.1, 0)),
    roofNumber(k, "特急", 3.6, { ...ROOF, paint: p.first }),
    chassis(k),
    bulkhead(k, END),
    stern(k),
  );
}

function cockpit(k: Kit): Piece {
  const p = railPaints(k);
  const car: readonly Station[] = [[-END, 1, TOP], ...NOSE];
  const lamps = { from: 8.1, to: 8.9 };
  return joined(
    both(skin({ car, strip: SKIRT, paint: p.trim })),
    both(skin({ car, strip: HULL, paint: p.first })),
    both(skin({ car, strip: BELT, paint: p.second, to: 7.1 })),
    both(skin({ car, strip: BELT, paint: p.first, from: 7.1 })),
    both(skin({ car, strip: GLAZED, paint: p.glass, to: lamps.from })),
    both(skin({ car, strip: GLAZED, paint: p.beam, ...lamps })),
    both(skin({ car, strip: GLAZED, paint: p.first, from: lamps.to })),
    skin({ car, strip: CROWN, paint: p.first, to: 4.6 }),
    skin({ car, strip: CROWN, paint: p.glass, from: 4.6, to: 7.1 }),
    both(skin({ car, strip: [4, 6], paint: p.first, from: 7.1 })),
    skin({ car, strip: [6, 8], paint: p.second, from: 7.1 }),
  );
}

export function expressLead(k: Kit): Piece {
  const p = railPaints(k);
  const plough: readonly P2[] = [
    [-0.4, 0],
    [2.1, 0],
    [1.5, -0.52],
    [0, -0.52],
  ];
  const wiper = (s: number) =>
    k.rod([6.95, 1.06, s * 0.12], [5.75, 1.56, s * 0.95], 0.035, p.trim, 4);
  return joined(
    cockpit(k),
    glazing(k, -6.45, 5),
    doorway(k, -8.3),
    titled(k, `特急 ${TITLE}`, -3.2),
    sideSign(k, `特急 ${TITLE}`)?.at(-6.4, -0.18, 2.18),
    fairing(k).at(-5.2, TOP - 0.1, 0),
    fairing(k).at(1.6, TOP - 0.1, 0),
    roofNumber(k, "特急", 3.4, { ...ROOF, paint: p.first })?.at(-1.8, 0, 0),
    k.prism(plough, 3, p.trim, { bevel: 0, wear: 0 }).at(6.9, LOW + 0.05, 0),
    k.block(0.2, 0.5, 0.52, p.trim, 0, 0).at(9.72, -1.34, 0),
    ...[-0.62, 0.62].map((z) =>
      k.block(0.3, 0.1, 0.36, p.lamp, 0, 0).turn(0, 0, -9).at(4.3, 2.09, z),
    ),
    k.fine && joined(wiper(1), wiper(-1)),
    chassis(k),
    stern(k),
  );
}

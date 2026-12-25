import { CatmullRomCurve3, Vector3 } from "three";
import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import type { Paints } from "./paints.ts";
import { between, drum, SIDES, striped } from "./parts.ts";

const RUN = 8;
const BEND = 5;
const PITCH = 0.585;
const ROUND = (PITCH * BEND) / Math.PI;
const REAR = -1.5;
const FRONT = REAR + RUN * PITCH;
const LOW = -0.66;
const BELT = 1.03;
const WIDE = 1.08;

export const WHEELS = { fore: [FRONT, LOW, 0], hind: [REAR, LOW, 0] } as const;

const SHOE: readonly P2[] = [
  [-0.29, -0.05],
  [0.29, -0.05],
  [0.29, 0.05],
  [0.2, 0.22],
  [0.09, 0.06],
  [-0.09, 0.06],
  [-0.17, 0.22],
  [-0.28, 0.05],
];

export interface Crawler {
  frame: Piece;
  over: Piece;
  under: Piece;
  fore: Piece;
  hind: Piece;
}

function shoeOf(k: Kit, p: Paints): Piece {
  return joined(
    k.prism(SHOE, WIDE, p.tread, { bevel: 0, wear: 0 }),
    k.block(PITCH * 0.86, 0.14, 0.5, p.frame, 0, 0).at(0, -0.11, 0),
  );
}

export function tornBelt(k: Kit, p: Paints, through: readonly V3[]): Piece {
  const curve = new CatmullRomCurve3(through.map((spot) => new Vector3(...spot)));
  const steps = Math.round(curve.getLength() / PITCH);
  const shoe = shoeOf(k, p);
  const spots = curve.getSpacedPoints(k.fine ? steps : Math.ceil(steps / 3));
  return joined(
    ...spots.slice(1).map((spot, i) => {
      const last = spots[i]!;
      const from: V3 = [last.x, last.y, last.z];
      const long = k.fine ? 1 : 3;
      return between(
        shoe
          .copy()
          .grow(long, 1, 1)
          .at((PITCH * long) / 2, 0, 0),
        from,
        [spot.x, spot.y, spot.z],
      );
    }),
  );
}

function belts(k: Kit, p: Paints): Omit<Crawler, "frame"> {
  const twin = (piece: Piece) => joined(...SIDES.map((s) => piece.copy().at(0, 0, s * BELT)));
  const pad = k.prism(SHOE, WIDE, p.tread, { bevel: 0, wear: 0 }).at(0, ROUND, 0);
  const row = (flip: number) => (_: unknown, i: number) =>
    pad
      .copy()
      .turn(0, 0, flip)
      .at(REAR + (i + 0.5) * PITCH, LOW, 0);
  const run = (flip: number) => twin(joined(...Array.from({ length: RUN }, row(flip))));
  const fan = (from: number) => (_: unknown, i: number) =>
    pad.copy().turn(0, 0, from - ((i + 0.5) * 180) / BEND);
  const bend = (from: number, wheel: Piece) =>
    twin(joined(wheel, ...Array.from({ length: BEND }, fan(from))));
  const teeth = Array.from({ length: BEND * 4 }, (_, i): P2 => {
    const a = (i / (BEND * 4)) * Math.PI * 2;
    const r = i % 2 === 0 ? 0.88 : 0.72;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const sprocket = joined(
    k.prism(teeth, 0.24, p.cast, { bevel: 0, wear: 0 }),
    drum(k, 0.5, 0.86, p.frame, 10),
    drum(k, 0.28, 1.0, p.cast, 8),
  );
  const idler = joined(
    drum(k, 0.78, 0.34, p.cast, 16),
    drum(k, 0.52, 0.62, p.frame, 10),
    drum(k, 0.24, 0.94, p.cast, 8),
  );
  return { over: run(0), under: run(180), fore: bend(0, idler), hind: bend(180, sprocket) };
}

function solidBelts(k: Kit, p: Paints): Crawler {
  const line = Array.from({ length: 12 }, (_, i): P2 => {
    const fore = i < 6;
    const a = (((fore ? 90 : -90) - (i % 6) * 36) * Math.PI) / 180;
    const r = ROUND + 0.18;
    return [(fore ? FRONT : REAR) + Math.cos(a) * r, LOW + Math.sin(a) * r];
  });
  const belt = k.prism(line, WIDE, p.tread);
  const none = joined();
  const frame = joined(...SIDES.map((s) => belt.copy().at(0, 0, s * BELT)));
  return { frame, over: none, under: none, fore: none, hind: none };
}

function claw(k: Kit, p: Paints, grow: number): Piece {
  const shank: P2[] = [
    [-0.5, 0.42],
    [0.35, 0.6],
    [1.05, 0.3],
    [1.5, -0.35],
    [1.18, -0.55],
    [0.8, -0.18],
    [0.2, -0.22],
    [-0.5, -0.4],
  ];
  const tip: P2[] = [
    [1.0, -0.14],
    [1.24, 0.02],
    [1.66, -0.46],
    [1.86, -1.28],
    [1.42, -0.86],
  ];
  return joined(
    k.prism(shank, 0.42, p.body, { bevel: 0.05, wear: 0.1 }),
    k.prism(tip, 0.34, p.worn, { bevel: 0.05, wear: 0.1 }),
    k.fine && drum(k, 0.09, 0.56, p.cast, 8).at(1.18, -0.24, 0),
  ).grow(grow);
}

function rollers(k: Kit, p: Paints): Piece {
  const span = FRONT - REAR;
  const at = (share: number, y: number, r: number, wide: number) =>
    drum(k, r, wide, p.cast, 7).at(REAR + span * share, LOW + y, 0);
  return joined(
    k.block(span - 1.2, 0.56, 0.7, p.frame, 0.06).at((FRONT + REAR) / 2, LOW + 0.05, 0),
    ...[0.12, 0.31, 0.5, 0.69, 0.88].map((share) => at(share, -0.56, 0.24, 0.8)),
    ...[0.3, 0.72].map((share) => at(share, 0.6, 0.17, 0.66)),
  );
}

const SPINE = [
  [-2.5, 0.05, -0.75, 0.3],
  [-1.6, 0.5, -1.05, 0.42],
  [0.9, 0.55, -1.1, 0.42],
  [3.4, -0.1, -1.0, 0.42],
  [4.35, -0.25, -0.95, 0.42],
] as const;

const FENDER: readonly P2[] = [
  [-1.95, 0.42],
  [-1.4, 0.72],
  [0.75, 0.72],
  [1.2, 0.62],
  [1.2, 0.72],
  [0.8, 0.84],
  [-1.45, 0.84],
  [-2.05, 0.5],
];

const SPUR: readonly P2[] = [
  [-2.3, 0],
  [-2.3, -0.7],
  [-2.9, -0.75],
  [-3.25, -1.55],
  [-3.3, -0.55],
  [-2.9, -0.05],
];

export function crawler(k: Kit, p: Paints): Crawler {
  const parts = k.fine ? { frame: joined(), ...belts(k, p) } : solidBelts(k, p);
  const inner = k.fine ? rollers(k, p) : null;
  const beam = k.hull(
    SPINE.map(([x, high, low, half]): V3[] => [
      [x, high, half],
      [x, high, -half],
      [x, low, -half],
      [x, low, half],
    ]),
    p.deep,
  );
  const toe = k.hull(
    [-1.62, 1.62].map((z): V3[] => [
      [4.2, -0.05, z],
      [4.85, -0.2, z],
      [4.85, -0.86, z],
      [4.2, -1.0, z],
    ]),
    p.deep,
  );
  const fender = joined(
    k.prism(FENDER, WIDE + 0.12, p.body, { bevel: 0.03, wear: 0 }).at(0, 0, BELT),
    k.fine && striped(k, 2.1, 0.22, 0.04, p.yellow).at(-0.35, 0.72, BELT + WIDE / 2 + 0.08),
  );
  parts.frame.add(
    ...SIDES.map((s) => inner?.copy().at(0, 0, s * BELT)),
    beam,
    toe,
    fender,
    fender.copy().flip("z"),
    ...SIDES.map((s) => k.fine && drum(k, 0.62, 0.34, p.deep, 10).at(0, 0, s * 0.42)),
    ...[-0.7, 1.7].map((x) => k.fine && drum(k, 0.2, 2.5, p.frame, 9).at(x, LOW + 0.1, 0)),
    claw(k, p, 1.12).at(4.6, -0.42, 0),
    ...SIDES.map((s) =>
      claw(k, p, 0.92)
        .turn(0, s * -7, 0)
        .at(4.55, -0.55, s * 1.22),
    ),
    k.prism(SPUR, 0.34, p.worn, { bevel: 0.05, wear: 0.1 }),
  );
  return parts;
}

import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import type { Label } from "#/label/index.ts";
import type { Paints } from "./paints.ts";
import { between, drum, girder, print, SIDES } from "./parts.ts";
import type { Station } from "./parts.ts";

export const ELBOW: V3 = [3.0, 0.35, 0];
export const WRIST: V3 = [0.95, -2.05, 0];

const BOOM: readonly Station[] = [
  { x: 0.55, y: -0.25, up: 0.24, down: 0.24, wide: 0.5 },
  { x: 1.35, y: 0.62, up: 0.36, down: 0.4, wide: 0.52 },
  { x: 2.05, y: 0.82, up: 0.36, down: 0.38, wide: 0.5 },
  { x: 3.1, y: 0.28, up: 0.24, down: 0.24, wide: 0.42 },
];

const RENTAL: Label = print(1.5, 0.52, [
  { text: "レンタル", at: [0.75, 0.27], size: 0.38, fill: "#f3f1ea", weight: 900 },
]);

const pipeRam = (k: Kit, p: Paints, from: V3, to: V3, r: number): Piece => {
  const half = [0, 1, 2].map((i) => from[i]! + (to[i]! - from[i]!) * 0.58) as unknown as V3;
  return joined(k.rod(from, half, r, p.frame, 8), k.rod(half, to, r * 0.55, p.chrome, 7));
};

export function digger(k: Kit, p: Paints, paint: number): Piece {
  const shell = k.hull(
    [-0.78, 0.78].map((z): V3[] => [
      [0.05, 0.42, z],
      [-0.55, 0.62, z],
      [-1.75, 0.55, z],
      [-2.0, 0.1, z],
      [-1.8, -0.62, z],
      [0.05, -0.62, z],
    ]),
    paint,
    { bevel: 0.1, wear: 0.16 },
  );
  const roof = joined(
    k.block(1.35, 0.1, 1.42, paint, 0.03, 0).at(-0.62, 2.02, 0),
    ...SIDES.map((s) => k.rod([-1.2, 0.5, s * 0.6], [-1.12, 2.0, s * 0.6], 0.05, p.frame, 5)),
    ...SIDES.map((s) => k.rod([0.0, 0.35, s * 0.6], [-0.05, 2.0, s * 0.6], 0.05, p.frame, 5)),
  );
  const seat = joined(
    k.block(0.5, 0.16, 0.5, p.rubber, 0, 0).at(-0.75, 0.72, 0),
    k.block(0.14, 0.62, 0.5, p.rubber, 0, 0).turn(0, 0, 8).at(-1.02, 1.0, 0),
  );
  const sticker = k.stamp(k.block(1.5, 0.52, 0.03, paint, 0, 0), RENTAL).at(-1.0, 0.02, 0.8);
  const bodyOnly = joined(
    shell,
    roof,
    k.fine && seat,
    k.fine && sticker,
    k.fine && sticker.copy().flip("z"),
    drum(k, 0.62, 0.34, p.frame, 14).turn(90, 0, 0).at(-0.85, -0.78, 0),
  );
  const boom = joined(
    girder(k, BOOM, paint, { bevel: 0.05, wear: 0.1 }),
    k.block(0.7, 0.8, 0.62, p.frame, 0.06, 0).at(0.3, -0.25, 0),
    pipeRam(k, p, [0.62, -0.62, 0], [1.75, 0.42, 0], 0.15),
  );
  return joined(bodyOnly, boom);
}

const STICK: readonly Station[] = [
  { x: 1.05, y: -2.25, up: 0.15, down: 0.15, wide: 0.3 },
  { x: 0.1, y: -0.15, up: 0.25, down: 0.28, wide: 0.36 },
  { x: -0.3, y: 0.7, up: 0.13, down: 0.13, wide: 0.3 },
];

export function forearm(k: Kit, p: Paints, paint: number): Piece {
  return joined(
    girder(k, STICK, paint, { bevel: 0.04, wear: 0.08 }),
    drum(k, 0.2, 0.6, p.cast, 10),
    pipeRam(k, p, [-0.28, 0.72, 0], [-1.55, 0.95, 0], 0.13),
    k.fine && pipeRam(k, p, [0.35, -0.1, 0], [1.2, -1.6, 0], 0.11),
  );
}

const SCOOP: readonly P2[] = [
  [-0.12, 0.2],
  [0.3, 0.12],
  [0.62, -0.32],
  [0.52, -0.86],
  [0.08, -1.14],
  [-0.62, -1.02],
  [-0.56, -0.92],
  [0.02, -1.0],
  [0.4, -0.78],
  [0.48, -0.34],
  [0.2, 0],
];

export function bucket(k: Kit, p: Paints, paint: number): Piece {
  const side: P2[] = [
    [-0.12, 0.2],
    [0.3, 0.12],
    [0.62, -0.32],
    [0.52, -0.86],
    [0.08, -1.14],
    [-0.6, -1.02],
  ];
  if (!k.fine) return k.prism(side, 0.95, paint);
  const tooth = k.prism(
    [
      [-0.55, -0.9],
      [-0.6, -1.08],
      [-1.02, -1.0],
    ],
    0.13,
    p.worn,
    { bevel: 0, wear: 0 },
  );
  return joined(
    k.prism(SCOOP, 0.95, paint, { bevel: 0, wear: 0 }),
    ...SIDES.map((s) => k.prism(side, 0.06, paint, { bevel: 0, wear: 0 }).at(0, 0, s * 0.48)),
    ...[-0.4, -0.13, 0.13, 0.4].map((z) => tooth.copy().at(0, 0, z)),
    between(k.block(0.5, 0.18, 0.4, p.cast, 0, 0), [0, 0.02, 0], [0.4, 0.2, 0]),
  );
}

import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import type { Label } from "#/label/index.ts";
import type { Paints } from "./paints.ts";
import { bolted, boss, drum, girder, print, SIDES, striped } from "./parts.ts";
import type { Station } from "./parts.ts";

export const KNEE: V3 = [4.9, -5.15, 0.1];
export const ANKLE: V3 = [-5.1, -3.9, -0.3];
export const TOE: V3 = [2.3, -2.75, -0.2];
export const PINS = {
  quad: [2.35, 0.75, 0],
  crest: [1.35, 0.8, 0],
  ham: [0.75, -4.5, 0],
  calf: [-1.4, 0.55, 0],
  spur: [-1.3, 0.4, 0],
} as const satisfies Record<string, V3>;

const FEMUR: readonly Station[] = [
  { x: -1.15, y: 1.42, up: 0.95, down: 0.95, wide: 1.5 },
  { x: 0, y: 0, up: 1.7, down: 1.65, wide: 1.7 },
  { x: 2.2, y: -2.73, up: 1.3, down: 1.15, wide: 1.6 },
  { x: 4.1, y: -5.1, up: 0.95, down: 0.95, wide: 1.5 },
  { x: 5.15, y: -6.35, up: 0.7, down: 0.7, wide: 1.4 },
];

function gear(k: Kit, p: Paints, radius: number, wide: number, teeth: number): Piece {
  const line = Array.from({ length: teeth * 4 }, (_, i): P2 => {
    const a = ((i + (i % 4 < 2 ? 0.12 : -0.12)) / (teeth * 4)) * Math.PI * 2;
    const r = i % 4 < 2 ? radius : radius * 0.94;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  return k.fine
    ? k.prism(line, wide, p.cast, { bevel: 0, wear: 0, smooth: 10 })
    : drum(k, radius, wide, p.cast, 16);
}

function ear(k: Kit, p: Paints, [x, y]: V3, root: readonly P2[], gap: number): Piece {
  const r = 0.42;
  const line: P2[] = [...root, [x + r * 0.5, y + r], [x - r * 0.6, y + r * 0.9]];
  return joined(
    ...SIDES.map((s) => k.prism(line, 0.2, p.deep, { bevel: 0.04, wear: 0 }).at(0, 0, s * gap)),
    drum(k, 0.2, gap * 2 + 0.5, p.cast, 10).at(x, y, 0),
  );
}

export function thigh(k: Kit, p: Paints): Piece {
  const quad: P2[] = [
    [0.7, 1.2],
    [2.6, -1.4],
  ];
  const ham: P2[] = [
    [-0.4, -2.0],
    [2.2, -4.9],
  ];
  return joined(
    girder(k, FEMUR, p.deep, { lip: 0.08 }),
    gear(k, p, 2.05, 0.34, 20).at(0, 0, -1.05),
    drum(k, 1.85, 0.5, p.frame, 24).at(0, 0, -0.98),
    boss(k, p, 1.3, 2.2, p.deep),
    boss(k, p, 1.02, 2.15, p.frame).at(...KNEE),
    ear(k, p, PINS.quad, quad, 0.62),
    ear(k, p, PINS.ham, ham, 0.5),
  );
}

const AXIS: P2 = [0.628, -0.778];

function drumstick(k: Kit, paint: number): Piece {
  const rows = [
    [-2.7, 1.25, 1.25, 1.25],
    [-1.7, 2.35, 2.3, 1.75],
    [0, 3.0, 2.95, 1.98],
    [2.1, 2.75, 2.35, 1.9],
    [4.2, 1.85, 1.5, 1.6],
    [5.7, 1.3, 1.1, 1.35],
  ] as const;
  const sections = rows.map(([t, up, down, out]): V3[] => {
    const at = (off: number, z: number): V3 => [
      AXIS[0] * t - AXIS[1] * off,
      AXIS[1] * t + AXIS[0] * off,
      z,
    ];
    const cut = 0.62;
    return [
      at(up, 0.15),
      at(up, out - cut),
      at(up - cut, out),
      at(cut - down, out),
      at(-down, out - cut),
      at(-down, 0.15),
    ];
  });
  return k.hull(sections, paint, { bevel: 0.09, wear: 0.28 });
}

function number(text: string): Label {
  return print(2.5, 2.5, [
    { text, at: [1.25, 0.95], size: 1.75, fill: "#f3f1ea", letters: "latin", weight: 900 },
    { text: "丸喰解体工業 機械部", at: [1.25, 2.1], size: 0.25, fill: "#f3f1ea" },
  ]);
}

export function thighCover(k: Kit, p: Paints, side: 1 | -1): Piece {
  const shell = drumstick(k, p.body);
  const hub = joined(
    drum(k, 1.55, 0.34, p.deep, 28).at(0, 0, 2.02),
    drum(k, 1.2, 0.5, p.cast, 24).at(0, 0, 2.02),
    drum(k, 0.52, 0.66, p.frame, 16).at(0, 0, 2.05),
    bolted(k, 1.38, 16, 0.085, p.cast)?.at(0, 0, 2.17),
    bolted(k, 0.86, 10, 0.1, p.frame)?.at(0, 0, 2.25),
  );
  const plate = k
    .stamp(k.block(2.5, 2.5, 0.03, p.body, 0, 0), number("78"))
    .turn(0, 0, -14)
    .turn(-6, 6, 0)
    .at(2.35, -2.75, 1.9);
  const step = (x: number, y: number) =>
    k.fine &&
    k.tube(
      [
        [x, y, 1.9],
        [x, y, 2.2],
        [x + 0.62, y - 0.02, 2.2],
        [x + 0.62, y - 0.02, 1.9],
      ],
      0.05,
      p.pale,
      { sides: 5 },
    );
  const band = striped(k, 2.6, 0.42, 0.06, p.yellow).turn(0, 0, 39).at(3.75, -3.95, 1.52);
  return joined(
    shell,
    hub,
    plate,
    band,
    step(-2.4, -0.4),
    step(-2.25, 0.35),
    step(-1.9, 1.1),
    side > 0 && k.block(0.9, 0.6, 0.3, p.frame, 0.03, 0).at(-1.3, -1.9, 1.95),
  );
}

const SHIN: readonly Station[] = [
  { x: 0.75, y: 0.63, up: 0.4, down: 0.8, wide: 1.55 },
  { x: 0, y: 0, up: 0.95, down: 1.0, wide: 1.7 },
  { x: -1.6, y: -1.34, up: 0.8, down: 0.92, wide: 1.45 },
  { x: -3.6, y: -3.02, up: 0.58, down: 0.66, wide: 1.25 },
  { x: -5.35, y: -4.5, up: 0.55, down: 0.55, wide: 1.2 },
];

export function shin(k: Kit, p: Paints): Piece {
  const crest: P2[] = [
    [-0.5, 0.9],
    [0.95, -0.85],
    [1.75, 0.55],
    [1.45, 1.22],
    [0.95, 1.2],
  ];
  const calf: P2[] = [
    [-0.1, 1.05],
    [-2.6, -1.2],
    [-1.85, 0.6],
  ];
  return joined(
    girder(k, SHIN, p.body, { lip: 0.07 }),
    ...SIDES.map((s) =>
      k.prism(crest, 0.24, p.body, { bevel: 0.05, wear: 0.12 }).at(0, 0, s * 0.72),
    ),
    drum(k, 0.24, 1.9, p.cast, 10).at(...PINS.crest),
    ...SIDES.map((s) => k.prism(calf, 0.2, p.deep, { bevel: 0.04, wear: 0 }).at(0, 0, s * 0.48)),
    drum(k, 0.2, 1.3, p.cast, 10).at(...PINS.calf),
    k.fine &&
      k.hose(
        [
          [0.4, -0.75, 0.8],
          [-1.4, -1.9, 0.82],
          [-3.4, -3.4, 0.72],
          [-4.7, -4.6, 0.7],
        ],
        0.09,
        p.rubber,
      ),
    k.fine &&
      k.hose(
        [
          [0.3, -0.5, 0.84],
          [-1.5, -1.65, 0.8],
          [-3.5, -3.15, 0.74],
          [-4.6, -4.2, 0.72],
        ],
        0.09,
        p.rubber,
      ),
  );
}

const HOCK: readonly Station[] = [
  { x: -0.4, y: 0.53, up: 0.6, down: 0.75, wide: 1.35 },
  { x: 0, y: 0, up: 0.85, down: 0.9, wide: 1.45 },
  { x: 1.1, y: -1.45, up: 0.68, down: 0.72, wide: 1.1 },
  { x: 1.95, y: -2.57, up: 0.5, down: 0.5, wide: 0.62 },
  { x: 2.5, y: -3.3, up: 0.42, down: 0.42, wide: 0.5 },
];

export function hock(k: Kit, p: Paints): Piece {
  const lever: P2[] = [
    [0.35, 0.8],
    [0.2, -0.85],
    [-1.35, 0.02],
    [-1.7, 0.42],
    [-1.35, 0.82],
  ];
  return joined(
    girder(k, HOCK, p.frame, { lip: 0.06 }),
    boss(k, p, 0.92, 1.95, p.body),
    ...SIDES.map((s) =>
      k.prism(lever, 0.22, p.frame, { bevel: 0.05, wear: 0.1 }).at(0, 0, s * 0.42),
    ),
    drum(k, 0.2, 1.2, p.cast, 10).at(...PINS.spur),
    drum(k, 0.34, 1.35, p.cast, 14).at(...TOE),
    k.fine && striped(k, 1.5, 0.34, 0.04, p.yellow).turn(0, 0, -53).at(1.0, -1.35, 0.58),
    k.fine && striped(k, 1.5, 0.34, 0.04, p.yellow).turn(0, 0, -53).at(1.0, -1.35, -0.58),
  );
}

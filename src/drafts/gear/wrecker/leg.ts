import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import { INK, PAPER, skinned } from "./livery.ts";
import type { Paints } from "./paints.ts";
import { bolted, boss, drum, girder, SIDES, striped, studs } from "./parts.ts";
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
    drum(k, 1.85, 0.5, p.frame, 20).at(0, 0, -0.98),
    drum(k, 1.3, 2.2, p.deep, 18),
    boss(k, p, 1.02, 2.15, p.frame).at(...KNEE),
    ear(k, p, PINS.quad, quad, 0.62),
    ear(k, p, PINS.ham, ham, 0.5),
  );
}

const AXIS: P2 = [0.628, -0.778];

const along = (t: number, off: number): P2 => [
  AXIS[0] * t - AXIS[1] * off,
  AXIS[1] * t + AXIS[0] * off,
];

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
    const at = (off: number, z: number): V3 => [...along(t, off), z];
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

const COVER = [-2.9, -5.15, 4.6, 2.9] as const;

export function thighCover(k: Kit, p: Paints, side: 1 | -1): Piece {
  const shell = skinned(k, drumstick(k, p.body), { side, fine: 30, frame: COVER }, (c) => [
    c.fill([along(1.7, 3.2), along(2.1, 3.2), along(2.1, -3.2), along(1.7, -3.2)], PAPER),
    c.fill([along(2.22, 3.2), along(2.32, 3.2), along(2.32, -3.2), along(2.22, -3.2)], PAPER),
    c.text("78", along(3.86, 0.12), 1.95, { letters: "latin", turn: 26 }),
    c.text("丸喰解体工業 機械部", along(3.9, -1.22), 0.26, { turn: 51 }),
    c.tape(along(5.62, -1.6), along(5.62, 1.6), 0.5),
    c.seam(along(-1.75, 2.5), along(-1.75, -2.5)),
    c.seam(along(-1.75, 1.6), along(0.2, 2.25), along(1.9, 2.05)),
    c.seam(along(-1.75, -1.6), along(0.2, -2.2), along(1.9, -1.75)),
    c.rivets(along(-1.45, 1.95), along(1.75, 2.35), 8),
    c.rivets(along(-1.45, -1.9), along(1.75, -2.1), 8),
    c.seam(along(3.0, 1.75), along(5.3, 1.0)),
  ]);
  const hub = joined(
    drum(k, 1.55, 0.34, p.deep, 26).at(0, 0, 2.02),
    drum(k, 1.2, 0.5, p.cast, 22).at(0, 0, 2.02),
    drum(k, 0.55, 0.72, p.frame, 14).at(0, 0, 2.05),
    bolted(k, 0.9, 8, 0.14, p.frame)?.at(0, 0, 2.25),
  );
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
  const pad = k.fine
    ? joined(
        k.block(1.5, 1.0, 0.16, p.cast, 0.05, 0.08),
        studs(
          k,
          [
            [-0.55, -0.32],
            [0.55, -0.32],
            [-0.55, 0.32],
            [0.55, 0.32],
          ],
          0.12,
          p.frame,
        )?.at(0, 0, 0.08),
      )
        .turn(0, 0, 39)
        .at(...along(-0.1, -2.15), 1.98)
    : null;
  return joined(shell, hub, pad, step(-2.4, 0.2), step(-2.15, 0.95), step(-1.8, 1.7));
}

const SHIN: readonly Station[] = [
  { x: 0.75, y: 0.63, up: 0.45, down: 0.85, wide: 1.7 },
  { x: 0, y: 0, up: 1.05, down: 1.15, wide: 1.95 },
  { x: -1.6, y: -1.34, up: 1.0, down: 1.2, wide: 1.8 },
  { x: -3.6, y: -3.02, up: 0.72, down: 0.82, wide: 1.55 },
  { x: -5.35, y: -4.5, up: 0.62, down: 0.62, wide: 1.4 },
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
  const bone = skinned(k, girder(k, SHIN, p.body, { lip: 0.07 }), { fine: 26 }, (c) => [
    c.seam([-1.0, 0.6], [-2.2, -2.9]),
    c.rivets([-1.5, -0.45], [-3.3, -2.0], 6),
    c.tape([-4.85, -4.62], [-3.1, -3.15], 0.5),
  ]);
  const care = k.fine
    ? skinned(k, k.block(2.1, 0.58, 0.05, p.yellow, 0, 0), { fine: 40 }, (c) => [
        c.text("足元注意", [0, 0], 0.46, { fill: INK }),
      ])
        .turn(0, 0, 40)
        .at(-1.95, -1.8, 0.93)
    : null;
  return joined(
    bone,
    care,
    ...SIDES.map((s) =>
      k.prism(crest, 0.24, p.body, { bevel: 0.05, wear: 0.12 }).at(0, 0, s * 0.72),
    ),
    drum(k, 0.24, 1.9, p.cast, 10).at(...PINS.crest),
    ...SIDES.map((s) => k.prism(calf, 0.2, p.deep, { bevel: 0.04, wear: 0 }).at(0, 0, s * 0.48)),
    drum(k, 0.2, 1.3, p.cast, 10).at(...PINS.calf),
    k.fine &&
      k.hose(
        [
          [0.4, -0.85, 0.95],
          [-1.4, -2.2, 0.98],
          [-3.4, -3.75, 0.85],
          [-4.7, -4.75, 0.75],
        ],
        0.09,
        p.rubber,
      ),
    k.fine &&
      k.hose(
        [
          [0.3, -0.85, -0.95],
          [-1.5, -2.25, -0.98],
          [-3.5, -3.8, -0.85],
          [-4.6, -4.7, -0.75],
        ],
        0.09,
        p.rubber,
      ),
  );
}

const HOCK: readonly Station[] = [
  { x: -0.4, y: 0.53, up: 0.65, down: 0.8, wide: 1.5 },
  { x: 0, y: 0, up: 0.95, down: 1.0, wide: 1.65 },
  { x: 1.1, y: -1.45, up: 0.8, down: 0.85, wide: 1.35 },
  { x: 1.95, y: -2.57, up: 0.56, down: 0.56, wide: 0.66 },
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
    boss(k, p, 0.98, 2.1, p.body),
    ...SIDES.map((s) =>
      k.prism(lever, 0.22, p.frame, { bevel: 0.05, wear: 0.1 }).at(0, 0, s * 0.42),
    ),
    drum(k, 0.2, 1.2, p.cast, 10).at(...PINS.spur),
    drum(k, 0.34, 1.35, p.cast, 14).at(...TOE),
    k.fine && striped(k, 1.5, 0.34, 0.04, p.yellow).turn(0, 0, -53).at(1.0, -1.35, 0.7),
    k.fine && striped(k, 1.5, 0.34, 0.04, p.yellow).turn(0, 0, -53).at(1.0, -1.35, -0.7),
  );
}

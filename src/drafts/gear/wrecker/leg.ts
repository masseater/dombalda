import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import { INK, PAPER, skinned } from "./livery.ts";
import type { Paints } from "./paints.ts";
import { between, bolted, boss, drum, girder, rolled, SIDES, striped, studs } from "./parts.ts";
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
  { x: -1.3, y: 1.6, up: 1.2, down: 1.2, wide: 1.9 },
  { x: 0, y: 0, up: 2.1, down: 2.05, wide: 2.15 },
  { x: 2.2, y: -2.73, up: 1.62, down: 1.45, wide: 2.0 },
  { x: 4.1, y: -5.1, up: 1.15, down: 1.15, wide: 1.8 },
  { x: 5.15, y: -6.35, up: 0.8, down: 0.8, wide: 1.65 },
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
    drum(k, 2.2, 0.5, p.frame, 20).at(0, 0, -1.2),
    drum(k, 1.6, 2.7, p.deep, 18),
    boss(k, p, 1.2, 2.5, p.frame).at(...KNEE),
    k.fine && ear(k, p, PINS.quad, quad, 0.74),
    k.fine && ear(k, p, PINS.ham, ham, 0.62),
  );
}

const AXIS: P2 = [0.628, -0.778];

const along = (t: number, off: number): P2 => [
  AXIS[0] * t - AXIS[1] * off,
  AXIS[1] * t + AXIS[0] * off,
];

function drumstick(k: Kit, paint: number): Piece {
  const rows = [
    [-2.95, 1.6, 1.6, 1.6],
    [-1.8, 3.0, 2.95, 2.2],
    [0, 3.9, 3.8, 2.5],
    [2.1, 3.6, 3.1, 2.42],
    [4.2, 2.4, 1.95, 2.05],
    [5.75, 1.6, 1.36, 1.7],
  ] as const;
  const sections = rows.map(([t, up, down, out]): V3[] => {
    const at = (off: number, z: number): V3 => [...along(t, off), z];
    const cut = 0.8;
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

const COVER = [-3.6, -5.55, 5.1, 3.5] as const;
const flank = (t: number, off: number): P2 => along(t, off * 1.28);

export function thighCover(k: Kit, p: Paints, side: 1 | -1): Piece {
  const shell = skinned(k, drumstick(k, p.body), { side, fine: 30, frame: COVER }, (c) => [
    c.fill([flank(1.95, 3.2), flank(2.4, 3.2), flank(2.4, -3.2), flank(1.95, -3.2)], PAPER),
    c.fill([flank(2.54, 3.2), flank(2.66, 3.2), flank(2.66, -3.2), flank(2.54, -3.2)], PAPER),
    c.text("78", flank(4.05, 0.1), 2.3, { letters: "latin", turn: 26 }),
    c.text("丸喰解体工業 機械部", flank(3.9, -1.28), 0.3, { turn: 51 }),
    c.tape(flank(5.68, -1.6), flank(5.68, 1.6), 0.5),
    c.seam(flank(-1.95, 2.5), flank(-1.95, -2.5)),
    c.seam(flank(-1.95, 1.7), flank(0.2, 2.3), flank(1.9, 2.1)),
    c.seam(flank(-1.95, -1.7), flank(0.2, -2.25), flank(1.9, -1.8)),
    c.rivets(flank(-1.6, 2.05), flank(1.75, 2.4), 9),
    c.rivets(flank(-1.6, -2.0), flank(1.75, -2.15), 9),
    c.seam(flank(3.0, 1.75), flank(5.3, 1.0)),
  ]);
  const hub = joined(
    drum(k, 2.1, 0.4, p.frame, 26).at(0, 0, 2.55),
    drum(k, 1.72, 0.62, p.pale, 24).at(0, 0, 2.55),
    drum(k, 0.98, 0.84, p.cast, 16).at(0, 0, 2.55),
    drum(k, 0.5, 1.06, p.frame, 12).at(0, 0, 2.55),
    bolted(k, 1.36, 10, 0.15, p.cast)?.at(0, 0, 2.84),
  );
  const step = (x: number, y: number) =>
    k.fine &&
    k.tube(
      [
        [x, y, 2.1],
        [x, y, 2.6],
        [x + 0.7, y - 0.02, 2.6],
        [x + 0.7, y - 0.02, 2.1],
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
        .at(...flank(-0.1, -2.28), 2.42)
    : null;
  return joined(shell, hub, pad, step(-3.0, 0.3), step(-2.7, 1.1), step(-2.2, 1.9));
}

const SHIN: readonly Station[] = [
  { x: 0.75, y: 0.63, up: 0.5, down: 0.95, wide: 2.0 },
  { x: 0, y: 0, up: 1.2, down: 1.3, wide: 2.3 },
  { x: -1.6, y: -1.34, up: 1.15, down: 1.4, wide: 2.1 },
  { x: -3.6, y: -3.02, up: 0.82, down: 0.94, wide: 1.8 },
  { x: -5.35, y: -4.5, up: 0.7, down: 0.7, wide: 1.6 },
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
        .at(-1.95, -1.8, 1.07)
    : null;
  const flask: P2[] = [
    [0, 0],
    [0.34, 0.06],
    [0.62, 0.34],
    [0.62, 2.9],
    [0.34, 3.2],
    [0.16, 3.26],
    [0.16, 3.6],
    [0, 3.6],
  ];
  const bottle = (side: number) => {
    const [from, to]: V3[] = [
      [-0.55, -1.75, side * 1.1],
      [-3.6, -4.3, side * 0.86],
    ];
    return k.fine
      ? between(rolled(k, flask, p.pale, 12), from!, to!)
      : k.rod(from!, to!, 0.62, p.pale, 9);
  };
  const strap = (share: number) =>
    k.fine &&
    k
      .block(0.26, 1.5, 3.5, p.cast, 0, 0)
      .turn(0, 0, 40)
      .at(-0.55 - 3.05 * share, -1.75 - 2.55 * share, 0);
  return joined(
    bone,
    care,
    ...SIDES.map(bottle),
    strap(0.24),
    strap(0.66),
    ...SIDES.map((s) =>
      k.prism(crest, 0.24, p.body, { bevel: 0.05, wear: 0.12 }).at(0, 0, s * 0.84),
    ),
    k.fine && drum(k, 0.28, 2.2, p.cast, 10).at(...PINS.crest),
    ...SIDES.map(
      (s) => k.fine && k.prism(calf, 0.2, p.deep, { bevel: 0.04, wear: 0 }).at(0, 0, s * 0.56),
    ),
    k.fine && drum(k, 0.2, 1.5, p.cast, 10).at(...PINS.calf),
    k.fine &&
      k.hose(
        [
          [0.4, -0.95, 1.1],
          [-1.4, -2.35, 1.14],
          [-3.4, -3.85, 0.98],
          [-4.7, -4.8, 0.85],
        ],
        0.09,
        p.rubber,
      ),
    k.fine &&
      k.hose(
        [
          [0.3, -0.95, -1.1],
          [-1.5, -2.4, -1.14],
          [-3.5, -3.9, -0.98],
          [-4.6, -4.75, -0.85],
        ],
        0.09,
        p.rubber,
      ),
  );
}

const HOCK: readonly Station[] = [
  { x: -0.4, y: 0.53, up: 0.72, down: 0.88, wide: 1.72 },
  { x: 0, y: 0, up: 1.06, down: 1.1, wide: 1.9 },
  { x: 1.1, y: -1.45, up: 0.9, down: 0.95, wide: 1.55 },
  { x: 1.95, y: -2.57, up: 0.6, down: 0.6, wide: 0.68 },
  { x: 2.5, y: -3.3, up: 0.44, down: 0.44, wide: 0.5 },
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
    boss(k, p, 1.08, 2.36, p.body),
    ...SIDES.map((s) =>
      k.prism(lever, 0.22, p.frame, { bevel: 0.05, wear: 0.1 }).at(0, 0, s * 0.42),
    ),
    drum(k, 0.2, 1.2, p.cast, 10).at(...PINS.spur),
    drum(k, 0.34, 1.35, p.cast, 14).at(...TOE),
    k.fine && striped(k, 1.5, 0.34, 0.04, p.yellow).turn(0, 0, -53).at(1.0, -1.35, 0.8),
    k.fine && striped(k, 1.5, 0.34, 0.04, p.yellow).turn(0, 0, -53).at(1.0, -1.35, -0.8),
  );
}

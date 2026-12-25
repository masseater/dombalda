import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import type { Label } from "#/label/index.ts";
import type { Paints } from "./paints.ts";
import { bars, bolted, boss, drum, print, rolled, SIDES } from "./parts.ts";

export const HINGE = { upper: [3.3, 0.1, 0], jaw: [2.6, -2.1, 0] } as const;
export const BITE = { head: [1.25, 1.35, 0], jaw: [0.95, -3.2, 0] } as const;
export const BITE_WIDE = 2.05;

function tooth(k: Kit, p: Paints, long: number, thick: number, rake: number): Piece {
  const t = thick / 2;
  const ring = (y: number, half: number, deep: number, shift: number): V3[] => [
    [shift + deep, y, half],
    [shift + deep, y, -half],
    [shift - deep, y, -half],
    [shift - deep, y, half],
  ];
  const spike = k.hull(
    [
      ring(0.05, t * 0.86, t * 1.15, 0),
      ring(-long * 0.55, t * 0.62, t * 0.82, -rake * 0.35),
      ring(-long, t * 0.16, t * 0.2, -rake),
    ],
    p.worn,
    { bevel: 0.04, wear: 0, smooth: 20 },
  );
  if (!k.fine)
    return k.loft([ring(0.05, t, t * 1.15, 0), ring(-long, t * 0.2, t * 0.2, -rake)], p.worn);
  return joined(
    spike,
    k.hull(
      [ring(0.32, t * 1.15, t * 1.5, 0.03), ring(-long * 0.22, t * 1.05, t * 1.32, 0)],
      p.cast,
      {
        bevel: 0,
        wear: 0,
      },
    ),
  );
}

interface Rung {
  x: number;
  top: number;
  roof: number;
  brow: number;
  cheek: number;
  gum: number;
  lip: number;
}

const SNOUT: readonly Rung[] = [
  { x: 2.3, top: 1.35, roof: 0.85, brow: 0.7, cheek: 1.3, gum: -0.75, lip: 1.25 },
  { x: 4.3, top: 1.8, roof: 0.9, brow: 1.0, cheek: 1.55, gum: -0.35, lip: 1.5 },
  { x: 6.3, top: 1.5, roof: 0.78, brow: 0.7, cheek: 1.4, gum: -0.55, lip: 1.4 },
  { x: 8.1, top: 0.85, roof: 0.62, brow: 0.15, cheek: 1.15, gum: -0.95, lip: 1.15 },
  { x: 9.3, top: 0.05, roof: 0.5, brow: -0.45, cheek: 0.88, gum: -1.2, lip: 0.88 },
  { x: 9.75, top: -0.5, roof: 0.36, brow: -0.8, cheek: 0.62, gum: -1.3, lip: 0.62 },
];

const UPPER_TEETH = [
  [4.75, 0.7, 0.34],
  [5.6, 1.0, 0.4],
  [6.5, 1.35, 0.46],
  [7.45, 1.6, 0.5],
  [8.35, 1.3, 0.44],
] as const;

const lerpRung = (x: number, key: "gum" | "lip"): number => {
  const at = Math.max(
    1,
    SNOUT.findIndex((each) => each.x >= x),
  );
  const [a, b] = [SNOUT[at - 1]!, SNOUT[at]!];
  return a[key] + ((b[key] - a[key]) * (x - a.x)) / (b.x - a.x);
};

export function snout(k: Kit, p: Paints): Piece {
  const skin = k.hull(
    SNOUT.map(({ x, top, roof, brow, cheek, gum, lip }): V3[] => [
      [x, top, roof],
      [x, top, -roof],
      [x, brow, -cheek],
      [x, gum, -lip],
      [x, gum, lip],
      [x, brow, cheek],
    ]),
    p.worn,
    { bevel: 0.1, wear: 0.26, smooth: 32 },
  );
  const teeth = UPPER_TEETH.flatMap(([x, long, thick]) =>
    SIDES.map((s) =>
      tooth(k, p, long, thick, 0.3).at(
        x,
        lerpRung(x, "gum") - 0.02,
        s * (lerpRung(x, "lip") - 0.2),
      ),
    ),
  );
  const fangs = [
    [9.35, -0.62, 1.05],
    [9.72, -0.22, 1.3],
    [9.72, 0.22, 1.15],
    [9.35, 0.62, 1.1],
  ] as const;
  const cutter = SIDES.map((s) =>
    joined(
      k.block(1.5, 0.42, 0.26, p.chrome, 0.03, 0),
      ...[-0.45, 0, 0.45].map((x) => k.fine && drum(k, 0.09, 0.34, p.frame, 6).at(x, 0, 0)),
    ).at(3.7, -0.72, s * 0.95),
  );
  const ridge = k.hull(
    [
      [3.4, 1.72, 0.42],
      [4.4, 2.05, 0.45],
      [6.3, 1.72, 0.4],
      [8.1, 1.05, 0.34],
      [8.9, 0.5, 0.26],
    ].map(([x = 0, y = 0, z = 0]): V3[] => [
      [x, y, z],
      [x, y, -z],
      [x, y - 0.5, -z - 0.12],
      [x, y - 0.5, z + 0.12],
    ]),
    p.body,
    { bevel: 0.06, wear: 0.14 },
  );
  const plates = SIDES.map((s) =>
    k
      .prism(
        [
          [3.2, 0.95],
          [5.1, 0.85],
          [7.4, 0.3],
          [7.1, -0.28],
          [5.2, 0.0],
          [3.4, 0.05],
        ],
        0.12,
        p.cast,
        { bevel: 0.04, wear: 0.1 },
      )
      .turn(0, s * 5.5, 0)
      .at(0, 0, s * 2.0),
  );
  const nostrils = SIDES.map((s) =>
    joined(drum(k, 0.2, 0.3, p.frame, 10), k.fine && drum(k, 0.11, 0.36, p.void, 8))
      .turn(0, 60, 0)
      .at(9.0, 0.35, s * 0.42),
  );
  return joined(
    skin,
    ridge,
    ...plates,
    ...teeth,
    ...fangs.map(([x, z, long]) => tooth(k, p, long, 0.36, 0.16).at(x, -1.22, z)),
    ...cutter,
    ...nostrils,
    boss(k, p, 0.78, 3.7, p.cast).at(...HINGE.upper),
  );
}

const LOWER_TEETH = [
  [5.2, 0.65, 0.32],
  [6.1, 0.85, 0.36],
  [7.0, 1.0, 0.4],
  [7.9, 0.9, 0.38],
] as const;

interface Ply {
  x: number;
  high: number;
  low: number;
  z: number;
  thick: number;
}

const DENTARY: readonly Ply[] = [
  { x: 0.7, high: -2.75, low: -3.6, z: 1.3, thick: 0.42 },
  { x: 1.7, high: -1.75, low: -4.05, z: 1.32, thick: 0.46 },
  { x: 3.2, high: -1.45, low: -4.35, z: 1.32, thick: 0.52 },
  { x: 4.6, high: -2.0, low: -4.15, z: 1.28, thick: 0.52 },
  { x: 6.6, high: -2.3, low: -3.75, z: 1.12, thick: 0.5 },
  { x: 8.3, high: -2.3, low: -3.35, z: 0.9, thick: 0.46 },
  { x: 9.0, high: -2.4, low: -3.05, z: 0.72, thick: 0.42 },
];

export function mandible(k: Kit, p: Paints): Piece {
  const side = k.hull(
    DENTARY.map(({ x, high, low, z, thick }): V3[] => [
      [x, high, z + thick / 2],
      [x, high, z - thick / 2],
      [x, low, z - thick / 2 - 0.1],
      [x, low, z + thick / 2 - 0.1],
    ]),
    p.worn,
    { bevel: 0.09, wear: 0.24, smooth: 32 },
  );
  const chin = k.hull(
    [-0.9, 0.9].map((z): V3[] => [
      [9.05, -2.35, z],
      [9.35, -2.7, z],
      [8.95, -3.2, z],
      [8.0, -3.45, z],
      [7.9, -2.6, z],
    ]),
    p.worn,
    { bevel: 0.09, wear: 0.2 },
  );
  const teeth = LOWER_TEETH.flatMap(([x, long, thick]) =>
    SIDES.map((s) => {
      const share = (x - 4.6) / 3.7;
      return tooth(k, p, long, thick, 0.2)
        .flip("y")
        .at(x, -2.05 - share * 0.24, s * (1.27 - share * 0.36));
    }),
  );
  const front = [-0.5, 0, 0.5].map((z, i) =>
    tooth(k, p, [0.95, 1.15, 0.9][i]!, 0.36, 0.05).flip("y").at(9.0, -2.42, z),
  );
  const ties = [4.2, 5.6, 7.0].map((x, i) =>
    k.block(0.5, 0.42, 2.3 - i * 0.26, p.cast, 0.05, 0).at(x, -3.5 + i * 0.16, 0),
  );
  const strakes = [-0.45, 0.45].map((z) =>
    k.block(4.4, 0.2, 0.22, p.cast, 0.03, 0).turn(0, 0, 4).at(5.7, -3.15, z),
  );
  const cutter = SIDES.map((s) =>
    k.block(1.4, 0.4, 0.26, p.chrome, 0.03, 0).at(3.9, -1.65, s * 0.98),
  );
  const cheek = SIDES.map((s) =>
    k
      .prism(
        [
          [1.5, -2.4],
          [3.4, -2.2],
          [5.4, -2.75],
          [5.0, -3.6],
          [3.2, -3.9],
          [1.6, -3.55],
        ],
        0.14,
        p.cast,
        { bevel: 0.04, wear: 0.1 },
      )
      .at(0, 0, s * 1.6),
  );
  return joined(
    side,
    side.copy().flip("z"),
    chin,
    ...teeth,
    ...front,
    ...ties,
    ...strakes,
    ...cutter,
    ...cheek,
    boss(k, p, 0.86, 3.6, p.cast).at(...HINGE.jaw),
    drum(k, 0.3, BITE_WIDE * 2 + 0.7, p.frame, 12).at(...BITE.jaw),
    k.hull(
      [
        [0.35, -3.0, -3.55],
        [1.9, -2.6, -3.75],
      ].map(([x = 0, high = 0, low = 0]): V3[] => [
        [x, high, 1.5],
        [x, high, -1.5],
        [x, low, -1.5],
        [x, low, 1.5],
      ]),
      p.cast,
    ),
  );
}

function brow(k: Kit, p: Paints, side: 1 | -1): Piece {
  const rows = [
    [0.45, 5.55, 1.98, 0.62, 1.7],
    [1.6, 5.4, 2.3, 0.66, 2.3],
    [2.8, 4.95, 2.78, 0.56, 2.5],
    [3.85, 4.15, 3.0, 0.4, 2.0],
  ] as const;
  return k.hull(
    rows.map(([z, x, y, high, deep]): V3[] => [
      [x, y, side * z],
      [x - deep, y + high * 0.75, side * z],
      [x - deep, y + high * 0.35, side * z],
      [x - 0.14, y - high * 0.55, side * z],
    ]),
    p.body,
    { bevel: 0.07, wear: 0.16, smooth: 30 },
  );
}

export function skull(k: Kit, p: Paints): Piece {
  const cheek: P2[] = [
    [0.6, 1.5],
    [1.4, 2.5],
    [3.3, 2.35],
    [4.3, 1.1],
    [4.1, -0.5],
    [3.6, -1.3],
    [3.4, -2.7],
    [2.6, -3.1],
    [1.8, -2.6],
    [1.2, -1.1],
    [0.5, -0.7],
  ];
  const plates = SIDES.map((s) =>
    k.prism(cheek, 0.32, p.body, { bevel: 0.07, wear: 0.18 }).at(0, 0, s * 1.76),
  );
  const box = k.hull(
    (
      [
        [0.35, 1.1, -1.0, 1.05],
        [1.2, 2.2, -1.6, 1.6],
        [2.5, 2.2, -1.7, 1.6],
      ] as const
    ).map(([x, high, low, half]): V3[] => [
      [x, high, half * 0.8],
      [x, high, -half * 0.8],
      [x, low, -half],
      [x, low, half],
    ]),
    p.deep,
  );
  const ring = joined(
    rolled(
      k,
      [
        [0, -0.25],
        [1.3, -0.25],
        [1.3, 0.05],
        [1.12, 0.1],
        [1.12, 0.35],
        [1.36, 0.4],
        [1.36, 0.66],
        [0, 0.66],
      ],
      p.cast,
      24,
    ),
    bolted(k, 1.22, 14, 0.09, p.frame)?.turn(0, -90, 0).at(-0.26, 0, 0),
  );
  const motors = SIDES.map((s) =>
    rolled(
      k,
      [
        [0, -0.75],
        [0.26, -0.75],
        [0.26, 0.1],
        [0.34, 0.12],
        [0.34, 0.6],
        [0, 0.6],
      ],
      p.pale,
      12,
    ).at(0.3, 1.15, s * 0.85),
  );
  return joined(
    box,
    ...plates,
    ring,
    ...(k.fine ? motors : []),
    drum(k, 0.34, BITE_WIDE * 2 + 0.7, p.frame, 12).at(...BITE.head),
    brow(k, p, 1),
    brow(k, p, -1),
    k.fine && lines(k, p),
  );
}

function lines(k: Kit, p: Paints): Piece {
  return joined(
    ...SIDES.flatMap((s) =>
      [0, 1].map((i) =>
        k.hose(
          [
            [0.9 + i * 0.5, 1.5 + i * 0.4, s * (0.5 + i * 0.35)],
            [0.2 - i * 0.2, 2.35 + i * 0.35, s * (0.6 + i * 0.4)],
            [-0.9 - i * 0.2, 1.95 + i * 0.3, s * (0.62 + i * 0.4)],
            [-1.5, 0.95 + i * 0.1, s * (0.5 + i * 0.3)],
          ],
          0.1,
          p.rubber,
          8,
        ),
      ),
    ),
  );
}

const PLATE: Label = print(1.5, 0.42, [
  { rect: [0, 0, 1.5, 0.42], fill: "#f3f1ea" },
  { text: "挟まれ注意", at: [0.75, 0.21], size: 0.25, fill: "#b3231a", weight: 900 },
]);

export function cab(k: Kit, p: Paints): Piece {
  const [long, high, wide] = [2.3, 2.5, 2.05];
  const post = (x: number, z: number) =>
    k.block(0.16, high, 0.16, p.pale, 0.03, 0).at(x, high / 2, z);
  const [x, z] = [long / 2, wide / 2];
  const face: P2[] = [
    [-x, 0],
    [x + 0.12, 0],
    [x + 0.3, 0.9],
    [x - 0.18, high],
    [-x, high],
  ];
  const window: P2[] = [
    [-x + 0.28, 1.05],
    [x - 0.35, 1.05],
    [x - 0.5, high - 0.3],
    [-x + 0.28, high - 0.3],
  ];
  const side = (s: number) =>
    joined(
      k.prism(face, 0.1, p.pale, { bevel: 0.03, wear: 0, holes: [window] }).at(0, 0, s * z),
      k.fine && k.prism(window, 0.03, p.glass, { bevel: 0, wear: 0 }).at(0, 0, s * (z - 0.03)),
    );
  const lit = k
    .block(0.06, 1.55, wide - 0.36, p.lamp, 0, 0)
    .turn(0, 0, 8)
    .at(x - 0.12, 1.55, 0);
  if (!k.fine)
    return joined(
      k.block(long, high + 0.3, wide, p.pale, 0, 0).at(0, high / 2, 0),
      lit.at(0.18, 0, 0),
    );
  const shade = k.fine
    ? joined(
        k.block(0.14, 0.95, 0.72, p.void, 0.05, 0).at(x - 0.02, 1.15, 0.12),
        k.block(0.12, 0.34, 0.42, p.void, 0.05, 0).at(x - 0.02, 1.8, 0.12),
      )
    : null;
  const cage = joined(
    ...[-0.86, -0.52, -0.17, 0.17, 0.52, 0.86].map((at) =>
      k.rod([x + 0.42, 0.45, at], [x + 0.16, high - 0.05, at], 0.055, p.frame, 6),
    ),
    ...[0.45, 1.45, high - 0.05].map((y) => {
      const out = x + 0.42 - ((y - 0.45) / (high - 0.5)) * 0.26;
      return k.rod([out, y, -z], [out, y, z], 0.06, p.frame, 6);
    }),
  );
  const roof = joined(
    k.block(long + 0.1, 0.14, wide + 0.12, p.pale, 0.04, 0).at(0, high + 0.05, 0),
    bars(k, [long + 0.9, wide], [7, 3], 0.05, p.frame)
      .turn(-90, 0, 0)
      .turn(0, 0, -5)
      .at(0.4, high + 0.36, 0),
    ...[-z, z].map((side) =>
      k.block(long + 0.9, 0.14, 0.12, p.frame, 0, 0).at(0.4, high + 0.34, side),
    ),
  );
  return joined(
    k.block(long, 0.2, wide, p.frame, 0.04, 0).at(0, 0.05, 0),
    k.block(0.12, high, wide, p.pale, 0.03, 0).at(-x, high / 2, 0),
    side(1),
    side(-1),
    post(x - 0.12, z),
    post(x - 0.12, -z),
    k.hull(
      [-z, z].map((side): V3[] => [
        [x + 0.12, 0.02, side],
        [x + 0.3, 0.88, side],
        [x + 0.16, 0.92, side],
        [x - 0.02, 0.02, side],
      ]),
      p.pale,
      { bevel: 0.03, wear: 0 },
    ),
    lit,
    shade,
    k.fine && cage,
    k.fine ? roof : k.block(long + 0.9, 0.3, wide + 0.12, p.frame, 0, 0).at(0.4, high + 0.2, 0),
    k.fine && k.stamp(k.block(1.5, 0.42, 0.03, p.white, 0, 0), PLATE).at(-0.1, 0.62, z + 0.07),
  );
}

export function searchlight(k: Kit, p: Paints): Piece {
  if (!k.fine)
    return joined(
      drum(k, 0.95, 1.4, p.body, 16).turn(0, 90, 0).at(-0.3, 0, 0),
      drum(k, 0.84, 0.1, p.lamp, 16).turn(0, 90, 0).at(0.42, 0, 0),
    );
  const shell = rolled(
    k,
    [
      [0, -0.95],
      [0.42, -0.95],
      [0.78, -0.62],
      [0.95, 0.1],
      [0.95, 0.42],
      [0.84, 0.42],
      [0.84, 0.28],
    ],
    p.frame,
    22,
  );
  const lens = rolled(
    k,
    [
      [0.84, 0.26],
      [0.5, 0.34],
      [0, 0.38],
    ],
    p.lamp,
    22,
  );
  const guard = joined(
    ...[-0.42, 0, 0.42].map((z) => {
      const y = Math.sqrt(0.9 ** 2 - z * z);
      return k.rod([0.5, -y, z], [0.5, y, z], 0.045, p.frame, 5);
    }),
    k.rod([0.5, 0, -0.9], [0.5, 0, 0.9], 0.045, p.frame, 5),
  );
  const hood = k
    .turn(
      [
        [0.98, -0.5],
        [1.12, -0.5],
        [1.06, 1.25],
        [0.94, 1.25],
        [0.98, -0.5],
      ],
      p.body,
      { sides: 16, arc: 190 },
    )
    .turn(0, -85, 0)
    .turn(0, 0, -90);
  return joined(
    shell,
    lens,
    k.fine && guard,
    hood,
    ...SIDES.map((s) => k.block(0.3, 1.5, 0.14, p.cast, 0.03, 0).at(-0.2, -0.45, s * 1.05)),
    drum(k, 0.2, 2.3, p.cast, 10).at(-0.2, 0, 0),
    k.block(0.7, 0.3, 2.2, p.cast, 0.05, 0).at(-0.2, -1.2, 0),
  );
}

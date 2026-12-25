import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import { INK, RED, skinned } from "./livery.ts";
import type { Paints } from "./paints.ts";
import { drum, girder, ladder, louvre, rail, rolled, SIDES } from "./parts.ts";
import type { Station } from "./parts.ts";

export const DATUM: V3 = [-1, 15.8, 0];

const SPINE: readonly Station[] = [
  { x: -6.7, y: 16.7, up: 0.95, down: 1.0, wide: 2.0 },
  { x: -4.2, y: 17.4, up: 1.3, down: 1.3, wide: 2.3 },
  { x: 0, y: 17.7, up: 1.35, down: 1.35, wide: 2.4 },
  { x: 2.4, y: 17.0, up: 1.2, down: 1.5, wide: 2.4 },
  { x: 5.0, y: 16.0, up: 0.9, down: 1.3, wide: 2.1 },
];

function rib(k: Kit, p: Paints, grow: number): Piece {
  const outer: P2[] = [
    [0.9, 18.7],
    [2.2, 18.3],
    [2.95, 17.0],
    [3.15, 15.0],
    [2.75, 13.0],
    [1.8, 11.5],
    [0.4, 10.9],
  ];
  const inner: P2[] = [
    [0.4, 11.35],
    [1.55, 11.9],
    [2.35, 13.2],
    [2.68, 15.0],
    [2.5, 16.8],
    [1.9, 17.8],
    [0.9, 18.1],
  ];
  const line = [...outer, ...inner].map(([z, y]): P2 => [-z * grow, 15 + (y - 15) * grow]);
  const one = k.prism(line, 0.34, p.deep, { bevel: 0, wear: 0 }).turn(0, 90, 0);
  return joined(one, one.copy().flip("z"));
}

function engine(k: Kit, p: Paints): Piece {
  if (!k.fine) return k.block(7, 2.4, 2.6, p.frame).at(1, 14.6, 0);
  const heads = [-0.9, 0.1, 1.1, 2.1].map((x) =>
    k.block(0.78, 0.5, 1.9, p.cast, 0.06, 0).at(x, 16.0, 0),
  );
  const pots = [-1.0, 0, 1.0, 2.0].flatMap((x) =>
    SIDES.map((s) =>
      k.tube(
        [
          [x + 0.1, 15.9, s * 0.9],
          [x + 0.1, 15.75, s * 1.7],
          [x + 0.3, 15.2, s * 1.85],
        ],
        0.17,
        p.pipe,
        { sides: 5, caps: false },
      ),
    ),
  );
  return joined(
    k.block(4.2, 2.1, 2.4, p.frame, 0.12).at(0.7, 14.6, 0),
    ...heads,
    ...pots,
    ...SIDES.map((s) => k.rod([-1.3, 15.05, s * 1.9], [2.9, 15.05, s * 1.9], 0.24, p.pipe, 9)),
    rolled(
      k,
      [
        [0, 3.0],
        [0.95, 3.0],
        [1.1, 3.15],
        [1.1, 4.9],
        [0.95, 5.05],
        [0, 5.05],
      ],
      p.pale,
      18,
    ).at(0, 14.4, 0),
    drum(k, 0.62, 0.3, p.cast, 14).turn(0, 90, 0).at(2.95, 15.6, 0.7),
    drum(k, 0.42, 0.3, p.cast, 12).turn(0, 90, 0).at(2.95, 14.3, -0.9),
  );
}

const SLEW: readonly P2[] = [
  [2.0, 13.6],
  [2.0, 15.4],
  [2.55, 15.3],
  [2.55, 15.9],
  [2.1, 16.0],
  [2.1, 16.6],
  [0, 16.6],
];

export function pelvis(k: Kit, p: Paints): Piece {
  const body = k.hull(
    (
      [
        [-3.6, 15.0, 13.4, 1.5],
        [-2.2, 15.5, 12.9, 2.3],
        [0.4, 15.5, 12.9, 2.3],
        [1.7, 15.1, 13.6, 1.5],
      ] as const
    ).map(([x, high, low, half]): V3[] => [
      [x, high, half],
      [x, high, -half],
      [x, low, -half * 0.8],
      [x, low, half * 0.8],
    ]),
    p.frame,
  );
  const arm = girder(
    k,
    [
      { x: -4.7, y: 13.7, up: 0.5, down: 0.5, wide: 0.9, z: 3.4 },
      { x: -2.4, y: 14.2, up: 0.75, down: 0.75, wide: 1.2, z: 2.4 },
    ],
    p.frame,
  );
  return joined(
    body,
    arm,
    arm.copy().flip("z"),
    drum(k, 1.2, 7.3, p.cast, 20).at(-1, 14.6, 0),
    ...SIDES.map((s) => drum(k, 1.75, 0.5, p.deep, 18).at(-1, 14.6, s * 3.25)),
    k.turn(k.fine ? SLEW : SLEW.slice(2, 4), p.cast, { sides: 26 }).at(-1, 0, 0),
  );
}

export function backbone(k: Kit, p: Paints): Piece {
  const ribs = (
    [
      [4.7, 0.9],
      [3.3, 1],
      [1.9, 1.02],
      [0.5, 1],
      [-0.9, 0.94],
    ] as const
  )
    .filter((_, i) => k.fine || i % 4 === 0)
    .map(([x, grow]) => rib(k, p, grow).at(x, 0, 0));
  const keel = girder(
    k,
    [
      { x: -1.4, y: 11.9, up: 0.35, down: 0.35, wide: 1.2 },
      { x: 2.0, y: 11.05, up: 0.4, down: 0.35, wide: 1.5 },
      { x: 4.6, y: 11.5, up: 0.4, down: 0.35, wide: 1.4 },
      { x: 5.8, y: 13.0, up: 0.35, down: 0.35, wide: 1.2 },
    ],
    p.frame,
  );
  const breast = k.hull(
    (
      [
        [12.7, 5.0, 5.9, 1.2],
        [14.2, 4.6, 6.1, 2.0],
        [16.4, 4.4, 5.8, 1.9],
        [17.4, 4.2, 5.5, 1.3],
      ] as const
    ).map(([y, back, front, half]): V3[] => [
      [front, y, half * 0.8],
      [front, y, -half * 0.8],
      [back, y, -half],
      [back, y, half],
    ]),
    p.deep,
  );
  const cheeks = SIDES.map((s) =>
    k
      .prism(
        [
          [0.8, 19.0],
          [3.4, 19.2],
          [4.6, 18.2],
          [5.0, 16.4],
          [2.6, 15.8],
        ],
        0.36,
        p.body,
        { bevel: 0.06, wear: 0.14 },
      )
      .at(0, 0, s * 1.72),
  );
  const lamps = SIDES.map((s) => k.block(0.38, 0.3, 0.1, p.lamp, 0, 0).at(s * 1.05, 1.86, 0.16));
  const grille = joined(
    louvre(k, [2.5, 2.5], 9, p.cast, p.void),
    ...lamps,
    ...(k.fine
      ? [
          ...SIDES.map((s) => k.block(0.24, 2.9, 0.3, p.frame, 0.04, 0).at(s * 1.35, 0, 0)),
          ...[-1.38, 1.38].map((y) => k.block(2.9, 0.26, 0.3, p.frame, 0.04, 0).at(0, y, 0)),
          ...SIDES.map((s) => k.block(0.5, 0.42, 0.3, p.void, 0.04, 0).at(s * 1.05, 1.86, 0)),
        ]
      : []),
  )
    .turn(0, 90, 0)
    .turn(0, 0, 4)
    .at(6.12, 14.6, 0);
  return joined(
    grille,
    girder(k, SPINE, p.deep, { lip: 0.09 }),
    ...ribs,
    engine(k, p),
    keel,
    breast,
    ...cheeks,
    drum(k, 1.0, 4.1, p.frame, 16).at(2.6, 17.8, 0),
  );
}

function stack(k: Kit, p: Paints, high: number): Piece {
  const flap = k
    .turn(
      [
        [0, 0],
        [0.42, 0],
        [0.42, 0.06],
        [0, 0.1],
      ],
      p.cast,
      { sides: 12 },
    )
    .at(0.42, 0, 0)
    .turn(0, 0, 48)
    .at(-0.4, high + 0.04, 0);
  const pipe: P2[] = [
    [0.44, -0.6],
    [0.44, 0.35],
    [0.3, 0.45],
    [0.3, high],
    [0.36, high],
    [0.36, high - 0.5],
  ];
  const shield: P2[] = [
    [0.46, 0.7],
    [0.46, high * 0.72],
  ];
  return joined(
    k.turn(k.fine ? pipe : pipe.slice(2, 4), p.frame, { sides: 12 }),
    k.fine && k.turn(shield, p.pipe, { sides: 12, arc: 250 }),
    k.fine && flap,
  );
}

export function stacks(k: Kit, p: Paints): Piece {
  return joined(
    ...(
      [
        [-3.4, 18.5, 0.75, 2.5],
        [-2.2, 18.7, 0.75, 3.1],
        [-1.0, 18.9, 0.75, 2.75],
      ] as const
    ).map(([x, y, z, high]) => stack(k, p, high).turn(0, 0, 24).at(x, y, z)),
  );
}

const HOOD = [
  [-4.2, 18.9, 1.1, 2.0, 17.8, 3.0, 15.9, 3.1],
  [-3.4, 19.4, 1.15, 2.5, 18.3, 3.6, 15.5, 3.85],
  [1.0, 19.8, 1.15, 2.7, 18.6, 3.8, 15.4, 4.05],
  [3.9, 19.2, 1.15, 2.5, 17.9, 3.6, 15.5, 3.8],
  [4.8, 18.4, 1.1, 1.9, 17.2, 2.9, 15.9, 3.0],
] as const;

export function house(k: Kit, p: Paints, side: 1 | -1): Piece {
  const shell = k.hull(
    HOOD.map(([x, top, z0, z1, y1, z2, y2, z3]): V3[] => [
      [x, top, z0],
      [x, top - 0.25, z1],
      [x, y1, z2],
      [x, y2, z3],
      [x, y2, 2.6],
      [x, top - 0.8, z0],
    ]),
    p.body,
    { bevel: 0.09, wear: 0.26 },
  );
  skinned(k, shell, { side, fine: 36, frame: [-4.2, 15.4, 4.8, 19.8] }, (c) => [
    c.seam([-3.35, 15.5], [-3.1, 18.9]),
    c.seam([1.35, 15.5], [1.35, 18.35], [1.0, 19.2]),
    c.seam([-4.1, 18.15], [4.3, 18.15]),
    c.rivets([-2.9, 18.36], [4.0, 18.36], 15),
    c.tape([-4.0, 15.5], [4.6, 15.5], 0.3),
    ...(side > 0
      ? [c.text("丸喰解体工業", [-1.1, 18.0], 0.44)]
      : [
          c.text("丸喰解体", [-1.0, 17.1], 1.34, { wide: 0.86 }),
          c.text("機械部 78号", [-2.6, 16.1], 0.34),
          c.hatch([1.6, 15.95], [2.5, 1.95]),
        ]),
  ]);
  const vent = (x: number, wide: number, slats: number) =>
    louvre(k, [wide, 1.6], slats, p.frame, p.void).turn(-6, 0, 0).at(x, 16.9, 4.02);
  const walk = k.hull(
    [-3.6, 4.2].map((x): V3[] => [
      [x, 15.55, 3.7],
      [x, 15.55, 5.0],
      [x, 15.4, 5.0],
      [x, 15.4, 3.7],
    ]),
    p.frame,
    { bevel: 0.03, wear: 0 },
  );
  const posts: V3[] = [-3.4, -1.5, 0.4, 2.3, 4.0].map((x) => [x, 15.5, 4.9]);
  return joined(
    shell,
    side > 0 ? joined(vent(-2.2, 1.7, 9), vent(-0.2, 1.7, 9)) : vent(2.85, 1.7, 9),
    side > 0 && k.block(1.5, 1.9, 0.08, p.pale, 0.03, 0).turn(-6, 0, 0).at(2.4, 16.85, 3.98),
    walk,
    rail(k, posts, 1.15, p.pale, 0.06),
  );
}

export function tank(k: Kit, p: Paints, side: 1 | -1): Piece {
  const rows = [
    [0.2, 15.2, 3.0, 3.5, 13.2, 3.3, 11.8, 2.4],
    [1.0, 15.3, 3.0, 4.1, 13.0, 3.95, 11.3, 2.7],
    [4.3, 15.3, 2.9, 3.9, 13.1, 3.75, 11.5, 2.6],
    [5.4, 14.9, 2.4, 3.1, 13.4, 3.0, 12.4, 2.1],
  ] as const;
  const shell = k.hull(
    rows.map(([x, top, z0, z1, y1, z2, y2, z3]): V3[] => [
      [x, top, z0],
      [x, top, z1],
      [x, y1, z2],
      [x, y2, z3],
      [x, y2, 1.6],
      [x, y1, 2.0],
    ]),
    p.pale,
    { bevel: 0.09, wear: 0.24 },
  );
  skinned(k, shell, { side, fine: 36, frame: [0.2, 11.3, 5.4, 15.3] }, (c) => [
    c.seam([1.0, 11.4], [1.0, 15.2]),
    c.seam([4.3, 11.6], [4.3, 15.2]),
    c.rivets([1.25, 15.0], [4.05, 15.0], 8),
    c.tape([1.0, 11.75], [4.4, 11.9], 0.34),
    side > 0
      ? c.text("軽油", [2.2, 14.1], 0.86, { fill: RED })
      : [
          c.text("火気厳禁", [2.75, 14.2], 0.74, { fill: RED }),
          c.text("軽油 3,200L", [2.75, 13.45], 0.4, { fill: INK }),
        ],
  ]);
  return joined(
    shell,
    side > 0
      ? ladder(k, 0.7, 3.4, p.frame).turn(5, 0, 0).at(3.9, 12.0, 3.95)
      : k.fine && drum(k, 0.3, 0.3, p.cast, 12).at(1.4, 14.75, 3.95),
  );
}

export function ballast(k: Kit, p: Paints): Piece {
  const lobe = (side: 1 | -1) =>
    skinned(
      k,
      k.hull(
        (
          [
            [2.0, -8.9, -4.6],
            [4.5, -8.8, -4.4],
            [5.7, -8.0, -4.4],
            [6.2, -6.8, -4.6],
          ] as const
        ).map(([z, back, front]): V3[] => [
          [front, 17.3, z],
          [back + 0.1, 17.3, z],
          [back, 14.9, z],
          [back + 1.1, 13.5, z],
          [front, 13.5, z],
        ]),
        p.body,
        { bevel: 0.14, wear: 0.36, smooth: 40 },
      ),
      { side, face: "rear", frame: [2, 13.5, 6.2, 17.3] },
      (c) => [
        c.seam([4.75, 13.6], [4.75, 17.2]),
        c.rivets([5.0, 16.9], [5.0, 15.0], 5),
        c.tape([2.1, 14.98], [6.1, 14.98], 0.42),
        side > 0
          ? [c.text("旋回範囲内", [3.35, 15.95], 0.4), c.text("立入禁止", [3.35, 15.6], 0.34)]
          : [c.text("何でも", [3.35, 15.95], 0.44), c.text("喰います", [3.35, 15.58], 0.4)],
      ],
    );
  const lamps = joined(
    k.block(0.12, 0.46, 1.7, p.void, 0.02, 0).at(-8.86, 16.65, 3.25),
    ...[2.7, 3.25, 3.8].map((z) => k.block(0.14, 0.32, 0.44, p.lamp, 0.02, 0).at(-8.92, 16.65, z)),
  );
  const lug = k.fine
    ? k.tube(
        [
          [-8.3, 17.2, 5.0],
          [-8.3, 17.62, 5.0],
          [-7.6, 17.62, 5.0],
          [-7.6, 17.2, 5.0],
        ],
        0.1,
        p.cast,
        { sides: 6 },
      )
    : null;
  const own = joined(lamps, lug);
  return joined(lobe(1), own, lobe(-1).flip("z"), own.copy().flip("z"));
}

export function crown(k: Kit, p: Paints): Piece {
  const slab = k.hull(
    (
      [
        [-6.0, -7.1, -4.7],
        [-5.4, -8.4, -4.5],
        [-3.8, -9.15, -4.4],
        [3.8, -9.15, -4.4],
        [5.4, -8.4, -4.5],
        [6.0, -7.1, -4.7],
      ] as const
    ).map(([z, back, front]): V3[] => [
      [front, 19.4, z],
      [back + 0.5, 19.4, z],
      [back, 18.95, z],
      [back, 17.35, z],
      [front, 17.35, z],
    ]),
    p.pale,
    { bevel: 0.12, wear: 0.34, smooth: 40 },
  );
  skinned(k, slab, { face: "rear", fine: 44, frame: [-6, 17.35, 6, 19.4] }, (c) => [
    c.text("丸喰", [-3.55, 18.22], 1.34, { fill: INK, wide: 1.16 }),
    c.text("解体", [3.55, 18.22], 1.34, { fill: INK, wide: 1.16 }),
    c.fill(
      [
        [-6, 17.35],
        [6, 17.35],
        [6, 17.5],
        [-6, 17.5],
      ],
      RED,
    ),
    c.text("工業", [5.62, 17.95], 0.34, { fill: INK }),
    c.rivets([-5.6, 19.1], [5.6, 19.1], 18),
  ]);
  return joined(
    slab,
    ...SIDES.map(
      (s) =>
        k.fine &&
        k.tube(
          [
            [-6.6, 19.3, s * 2.2],
            [-6.6, 19.85, s * 2.2],
            [-5.7, 19.85, s * 2.2],
            [-5.7, 19.3, s * 2.2],
          ],
          0.12,
          p.cast,
          { sides: 7 },
        ),
    ),
  );
}

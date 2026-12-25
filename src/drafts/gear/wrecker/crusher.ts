import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import type { Label } from "#/label/index.ts";
import { skinned, YELLOW } from "./livery.ts";
import type { Paints } from "./paints.ts";
import { bars, bolted, drum, print, rolled, SIDES, studs } from "./parts.ts";

export const HINGE = { upper: [3.3, 0.1, 0], jaw: [2.6, -2.1, 0] } as const;
export const BITE = { head: [1.25, 1.35, 0], jaw: [0.95, -3.2, 0] } as const;
export const BITE_WIDE = 2.05;

type Quad = readonly [number, number, number, number];

const box = (x: number, [high, low, near, far]: Quad): V3[] => [
  [x, high, far],
  [x, high, near],
  [x, low, near],
  [x, low, far],
];

export function tooth(
  k: Kit,
  p: Paints,
  long: number,
  thick: number,
  rake: number,
  held = true,
): Piece {
  const t = thick / 2;
  const ring = (y: number, half: number, deep: number, shift: number): V3[] => [
    [shift + deep, y, half],
    [shift + deep, y, -half],
    [shift - deep, y, -half],
    [shift - deep, y, half],
  ];
  if (!k.fine)
    return k.loft([ring(0.05, t, t * 1.15, 0), ring(-long, t * 0.2, t * 0.2, -rake)], p.fang);
  return joined(
    k.hull(
      [
        ring(0.05, t * 0.9, t * 1.2, 0),
        ring(-long * 0.55, t * 0.66, t * 0.86, -rake * 0.3),
        ring(-long, t * 0.14, t * 0.18, -rake),
      ],
      p.fang,
      { bevel: 0.05, wear: 0, smooth: 20 },
    ),
    held && k.block(thick * 1.5, 0.46, thick * 1.3, p.cast, 0, 0).at(0.02, 0.16, 0),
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
  { x: 2.4, top: 1.5, roof: 0.85, brow: 0.8, cheek: 1.35, gum: -0.6, lip: 1.3 },
  { x: 4.2, top: 1.95, roof: 0.95, brow: 1.0, cheek: 1.6, gum: -0.2, lip: 1.55 },
  { x: 5.8, top: 1.7, roof: 0.86, brow: 0.75, cheek: 1.55, gum: -0.5, lip: 1.52 },
  { x: 7.4, top: 1.2, roof: 0.74, brow: 0.35, cheek: 1.36, gum: -0.85, lip: 1.34 },
  { x: 8.8, top: 0.55, roof: 0.6, brow: -0.1, cheek: 1.12, gum: -0.95, lip: 1.1 },
  { x: 9.7, top: -0.1, roof: 0.48, brow: -0.55, cheek: 0.9, gum: -1.15, lip: 0.88 },
  { x: 10.15, top: -0.75, roof: 0.34, brow: -0.95, cheek: 0.66, gum: -1.5, lip: 0.64 },
];

function rungAt(x: number): Rung {
  const found = SNOUT.findIndex((each) => each.x >= x);
  const at = Math.max(1, found < 0 ? SNOUT.length - 1 : found);
  const [a, b] = [SNOUT[at - 1]!, SNOUT[at]!];
  const share = (x - a.x) / (b.x - a.x);
  const mix = (key: keyof Rung) => a[key] + (b[key] - a[key]) * share;
  return {
    x,
    top: mix("top"),
    roof: mix("roof"),
    brow: mix("brow"),
    cheek: mix("cheek"),
    gum: mix("gum"),
    lip: mix("lip"),
  };
}

function shell(k: Kit, stops: readonly number[], swell: number, paint: number): Piece {
  return k.hull(
    stops.map((x): V3[] => {
      const { top, roof, brow, cheek, gum, lip } = rungAt(x);
      return [
        [x, top + swell, roof],
        [x, top + swell, -roof],
        [x, brow, -cheek - swell],
        [x, gum, -lip - swell],
        [x, gum, lip + swell],
        [x, brow, cheek + swell],
      ];
    }),
    paint,
    { bevel: 0.1, wear: 0.2, smooth: 24 },
  );
}

const UPPER_TEETH = [
  [4.5, 0.75, 0.42, 0.25],
  [5.35, 1.15, 0.5, 0.34],
  [6.35, 1.6, 0.58, 0.42],
  [7.4, 1.3, 0.54, 0.4],
  [8.35, 1.45, 0.5, 0.3],
] as const;

const FANGS = [
  [9.45, -0.66, 1.2, 0.46],
  [9.95, -0.24, 0.95, 0.4],
  [9.95, 0.26, 1.35, 0.42],
  [9.45, 0.66, 0.6, 0.44],
] as const;

const WINDOW: readonly P2[] = [
  [3.35, 1.02],
  [5.75, 0.62],
  [5.35, 0.1],
  [4.15, 0.14],
];

function windows(k: Kit, p: Paints): Piece {
  const [cx, cy] = [4.65, 0.5];
  const frame = WINDOW.map(([x, y]): P2 => [cx + (x - cx) * 1.28, cy + (y - cy) * 1.55]);
  const one = joined(
    k.prism(WINDOW, 0.05, p.void, { bevel: 0, wear: 0 }),
    k.prism(frame, 0.12, p.cast, { bevel: 0.03, wear: 0, holes: [WINDOW] }).at(0, 0, 0.04),
    k.rod([3.7, 0.62, 0.0], [5.4, 0.36, 0.0], 0.13, p.chrome, 8),
    k.rod([3.5, 0.65, 0.0], [4.6, 0.49, 0.0], 0.2, p.frame, 8),
  ).at(0, 0, 1.76);
  return joined(one, one.copy().flip("z"));
}

function lips(k: Kit, p: Paints): Piece {
  const rail = k.hull(
    [3.5, 4.4, 5.8, 7.4, 8.9, 9.6].map((x) => {
      const { gum, lip } = rungAt(x);
      return box(x, [gum + 0.34, gum - 0.22, lip - 0.42, lip + 0.2]);
    }),
    p.worn,
    { bevel: 0.06, wear: 0.1, smooth: 24 },
  );
  skinned(k, rail, { fine: 36 }, (c) => c.beads([3.6, -0.1], [9.4, -0.9], 17, 0.42));
  return joined(rail, rail.copy().flip("z"));
}

const SPIKES = [
  [4.1, 1.12],
  [5.35, 0.95],
  [6.5, 0.85],
  [7.6, 0.74],
  [8.6, 0.62],
  [9.4, 0.5],
] as const;

function spikes(k: Kit, p: Paints): Piece {
  return joined(
    ...SPIKES.map(([x, size]) =>
      k
        .prism(
          [
            [-0.62, -0.3],
            [0.62, -0.3],
            [0.5, 0.04],
            [-0.5, 0.62],
            [-0.66, 0.2],
          ],
          0.56,
          p.cast,
          { bevel: 0.05, wear: 0.08 },
        )
        .grow(size)
        .turn(0, 0, -24)
        .at(x, rungAt(x).top + 0.16, 0),
    ),
  );
}

export function snout(k: Kit, p: Paints): Piece {
  const pivot = drum(k, 0.78, 3.9, p.cast, 16).at(...HINGE.upper);
  const teeth = joined(
    ...UPPER_TEETH.flatMap(([x, long, thick, rake], i) => {
      const { gum, lip } = rungAt(x);
      return SIDES.map((s) =>
        i === 3 && s > 0
          ? tooth(k, p, 0.5, thick, 0).at(x, gum - 0.16, s * (lip - 0.12))
          : tooth(k, p, long, thick, rake).at(x, gum - 0.16, s * (lip - 0.12)),
      );
    }),
    ...FANGS.map(([x, z, long, thick]) =>
      tooth(k, p, long, thick, 0.12, false).at(x, rungAt(x).gum - 0.02, z),
    ),
  );
  if (!k.fine)
    return joined(
      shell(k, [2.4, 4.2, 7.3], 0.12, p.body),
      shell(k, [7.3, 9.4, 10.15], 0.04, p.worn),
      teeth,
      pivot,
    );
  const rear = skinned(k, shell(k, [2.4, 4.2, 5.15], 0.18, p.body), {}, (c) => [
    c.rivets([3.0, 0.95], [5.0, 0.9], 6),
    c.seam([2.5, 0.1], [3.3, 0.02], [3.6, -0.3]),
  ]);
  const middle = skinned(k, shell(k, [4.95, 6.1, 7.25], 0.1, p.body), {}, (c) => [
    c.rivets([6.95, 0.6], [6.95, -0.45], 4),
    c.seam([5.95, 0.7], [6.35, -0.6]),
    c.tape([6.4, 0.18], [7.3, -0.1], 0.26),
  ]);
  const front = skinned(k, shell(k, [7.05, 8.0, 8.95], 0.03, p.body), {}, (c) => [
    c.rivets([8.7, 0.02], [8.7, -0.7], 3),
    c.tape([7.0, 0.05], [8.6, -0.42], 0.26),
  ]);
  const nose = skinned(k, shell(k, [8.75, 9.5, 10.15], 0.1, p.worn), {}, (c) => [
    c.beads([9.0, -0.72], [10.1, -1.1], 6, 0.36),
    c.rivets([8.95, 0.25], [8.95, -0.7], 4),
  ]);
  const slit: P2[] = [
    [-0.44, -0.1],
    [0.16, -0.17],
    [0.42, 0.06],
    [0.1, 0.16],
    [-0.36, 0.1],
  ];
  const nostrils = SIDES.map((s) =>
    joined(
      k.prism(slit, 0.3, p.void, { bevel: 0, wear: 0 }),
      k.prism(
        slit.map(([x, y]): P2 => [x * 1.35, y * 1.9 + 0.02]),
        0.2,
        p.cast,
        { bevel: 0.03, wear: 0, holes: [slit] },
      ),
    )
      .turn(0, 0, -30)
      .turn(0, s * 17, 0)
      .at(9.3, -0.28, s * 1.0),
  );
  return joined(
    rear,
    middle,
    front,
    nose,
    ...nostrils,
    windows(k, p),
    lips(k, p),
    spikes(k, p),
    teeth,
    pivot,
  );
}

const LOWER_TEETH = [
  [5.0, 0.7, 0.42],
  [5.95, 1.05, 0.48],
  [6.95, 0.85, 0.44],
  [7.95, 1.1, 0.44],
] as const;

interface Ply {
  x: number;
  high: number;
  low: number;
  z: number;
  thick: number;
}

const DENTARY: readonly Ply[] = [
  { x: 0.6, high: -2.7, low: -3.7, z: 1.34, thick: 0.42 },
  { x: 1.7, high: -1.7, low: -4.2, z: 1.36, thick: 0.46 },
  { x: 3.3, high: -1.4, low: -4.45, z: 1.36, thick: 0.5 },
  { x: 4.7, high: -2.05, low: -4.05, z: 1.32, thick: 0.5 },
  { x: 7.0, high: -2.4, low: -3.75, z: 1.16, thick: 0.48 },
  { x: 8.6, high: -2.4, low: -3.65, z: 0.94, thick: 0.44 },
  { x: 9.3, high: -2.45, low: -3.35, z: 0.78, thick: 0.4 },
];

const plyAt = (x: number): Ply => {
  const at = Math.max(
    1,
    DENTARY.findIndex((each) => each.x >= x),
  );
  const [a, b] = [DENTARY[at - 1]!, DENTARY[at]!];
  const mix = (key: keyof Ply) => a[key] + ((b[key] - a[key]) * (x - a.x)) / (b.x - a.x);
  return { x, high: mix("high"), low: mix("low"), z: mix("z"), thick: mix("thick") };
};

function dentary(k: Kit, p: Paints, side: 1 | -1): Piece {
  const flank = k.hull(
    DENTARY.map(({ x, high, low, z, thick }) =>
      box(x, [high, low, z - thick / 2, z + thick / 2]).map(([a, y, w]): V3 => [
        a,
        y,
        y === low ? w - 0.14 : w,
      ]),
    ),
    p.body,
    { bevel: 0.09, wear: 0.22, smooth: 24 },
  );
  skinned(k, flank, { side, fine: 36, frame: [0.6, -4.45, 9.3, -1.4] }, (c) => [
    c.tape([3.9, -3.75], [8.9, -3.3], 0.52, 0.72),
    c.seam([4.35, -2.2], [4.0, -4.3]),
    c.seam([6.6, -2.7], [6.6, -3.2]),
    c.text("挟まれ注意", [5.55, -2.86], 0.34, { fill: YELLOW }),
    c.rivets([4.65, -2.5], [4.5, -3.55], 4),
    c.rivets([8.75, -2.75], [8.75, -3.25], 2),
  ]);
  const rail = k.hull(
    [4.3, 5.2, 7.0, 8.6, 9.2].map((x) => {
      const { high, z } = plyAt(x);
      return box(x, [high + 0.14, high - 0.32, z - 0.34, z + 0.32]);
    }),
    p.worn,
    { bevel: 0.05, wear: 0.08, smooth: 24 },
  );
  const teeth = LOWER_TEETH.map(([x, long, thick], i) => {
    const { high, z } = plyAt(x);
    const size = i === 1 && side < 0 ? 0.45 : long;
    return tooth(k, p, size, thick, 0.22)
      .flip("y")
      .at(x, high + 0.1, z - 0.02);
  });
  return joined(flank, k.fine && rail, ...teeth);
}

export function mandible(k: Kit, p: Paints): Piece {
  const chin = k.hull(
    [-0.98, 0.98].map((z): V3[] => [
      [9.2, -2.35, z],
      [9.75, -2.75, z],
      [9.35, -3.5, z],
      [8.4, -3.85, z],
      [8.2, -2.7, z],
    ]),
    p.worn,
    { bevel: 0.1, wear: 0.2 },
  );
  const front = [-0.58, 0, 0.55].map((z, i) =>
    tooth(k, p, [1.1, 0.7, 1.35][i]!, 0.44, -0.12).flip("y").at(9.3, -2.42, z),
  );
  const floor = k.hull(
    [box(4.3, [-3.3, -3.8, -1.1, 1.1]), box(8.4, [-3.1, -3.5, -0.75, 0.75])],
    p.cast,
    { bevel: 0.05, wear: 0.1 },
  );
  const hinge = k.hull(
    [box(0.35, [-3.0, -3.55, -1.5, 1.5]), box(1.9, [-2.6, -3.75, -1.5, 1.5])],
    p.cast,
  );
  const cheek = SIDES.map((s) =>
    k
      .prism(
        [
          [0.5, -2.75],
          [1.7, -1.55],
          [3.2, -1.3],
          [4.1, -1.9],
          [3.9, -3.1],
          [2.6, -4.0],
          [1.2, -3.8],
        ],
        0.2,
        p.cast,
        {
          bevel: 0.05,
          wear: 0.1,
          holes: [
            [
              [2.7, -3.0],
              [3.4, -2.75],
              [3.3, -3.2],
              [2.6, -3.55],
            ],
          ],
        },
      )
      .at(0, 0, s * 1.66),
  );
  return joined(
    dentary(k, p, 1),
    dentary(k, p, -1).flip("z"),
    chin,
    ...front,
    floor,
    hinge,
    ...(k.fine ? cheek : []),
    k.fine && crumbs(k, p),
    drum(k, 0.86, 3.75, p.cast, 16).at(...HINGE.jaw),
    drum(k, 0.3, BITE_WIDE * 2 + 0.7, p.frame, 12).at(...BITE.jaw),
  );
}

function crumbs(k: Kit, p: Paints): Piece {
  const lump = k.loft(
    [
      [
        [-0.5, 0.2, 0.3],
        [-0.45, 0.3, -0.2],
        [-0.55, -0.25, -0.3],
        [-0.4, -0.2, 0.35],
      ],
      [
        [0.1, 0.42, 0.45],
        [0.05, 0.36, -0.42],
        [0.12, -0.4, -0.35],
        [0.0, -0.36, 0.4],
      ],
      [
        [0.55, 0.1, 0.2],
        [0.6, 0.15, -0.25],
        [0.5, -0.25, -0.2],
        [0.52, -0.2, 0.3],
      ],
    ],
    p.concrete,
    { smooth: 5 },
  );
  return joined(
    lump.turn(20, 35, 10).at(6.4, -2.75, 0.35),
    k.tube(
      [
        [6.2, -2.7, 0.3],
        [6.5, -2.0, 1.0],
        [6.5, -1.75, 1.7],
        [6.3, -2.5, 2.25],
        [5.9, -3.4, 2.4],
      ],
      0.07,
      p.rust,
      { sides: 5 },
    ),
    k.tube(
      [
        [6.6, -2.7, 0.2],
        [7.2, -2.1, -0.6],
        [7.5, -1.9, -1.5],
        [7.9, -2.3, -2.3],
      ],
      0.07,
      p.rust,
      { sides: 5 },
    ),
  );
}

const BROW = [
  [0.2, 5.0, 1.75, 0.75, 2.4],
  [1.35, 5.15, 1.95, 0.95, 3.0],
  [2.6, 4.75, 2.45, 0.9, 3.0],
  [3.75, 3.9, 2.95, 0.6, 2.2],
] as const;

function brow(k: Kit, p: Paints, side: 1 | -1): Piece {
  const visor = k.hull(
    BROW.map(([z, x, y, high, deep]): V3[] => [
      [x, y, side * z],
      [x - 0.55, y + high * 0.42, side * z],
      [x - deep, y + high * 0.5, side * z],
      [x - deep, y - high * 0.1, side * z],
      [x - 0.75, y - high * 0.42, side * z],
      [x - 0.08, y - high * 0.42, side * z],
    ]),
    p.body,
    { bevel: 0.08, wear: 0.2, smooth: 24 },
  );
  const horn = k
    .prism(
      [
        [0.75, -0.2],
        [0.55, 0.45],
        [-0.15, 0.95],
        [-1.15, 1.35],
        [-0.55, 0.65],
        [-0.65, -0.2],
      ],
      0.34,
      p.worn,
      { bevel: 0.05, wear: 0.1 },
    )
    .turn(side * 12, 0, 0)
    .at(3.3, 2.75, side * 2.3);
  const bolts = k.bolts(
    [
      [4.5, 2.16, side * 0.75],
      [4.5, 2.42, side * 1.65],
      [4.06, 2.82, side * 2.8],
    ],
    0.11,
    0.1,
    p.cast,
  );
  return joined(visor, horn, bolts);
}

export function skull(k: Kit, p: Paints): Piece {
  const cheek: P2[] = [
    [0.5, 1.4],
    [1.4, 2.4],
    [3.3, 2.2],
    [4.2, 1.1],
    [4.15, -0.35],
    [3.6, -0.95],
    [3.55, -2.4],
    [2.9, -3.05],
    [2.1, -2.9],
    [1.55, -2.0],
    [1.3, -0.9],
    [0.4, -0.5],
  ];
  const gapes: P2[] = [
    [1.3, 1.15],
    [2.4, 1.2],
    [2.2, 0.25],
    [1.45, 0.1],
  ];
  const plates = SIDES.map((s) =>
    k
      .prism(cheek, 0.36, p.body, { bevel: 0.08, wear: 0.2, holes: k.fine ? [gapes] : [] })
      .at(0, 0, s * 1.8),
  );
  const case_ = k.hull(
    [
      box(0.35, [1.1, -1.0, -0.95, 0.95]),
      box(1.2, [2.0, -1.6, -1.5, 1.5]),
      box(2.5, [2.0, -1.7, -1.5, 1.5]),
    ],
    p.deep,
  );
  const flange: P2[] = [
    [0, -0.25],
    [1.3, -0.25],
    [1.3, 0.05],
    [1.12, 0.1],
    [1.12, 0.35],
    [1.36, 0.4],
    [1.36, 0.66],
    [0, 0.66],
  ];
  const ring = k.fine
    ? joined(
        rolled(k, flange, p.cast, 18),
        bolted(k, 1.22, 10, 0.1, p.frame)?.turn(0, -90, 0).at(-0.26, 0, 0),
      )
    : k.rod([-0.25, 0, 0], [0.66, 0, 0], 1.3, p.cast, 16);
  const throat = joined(
    k.block(0.1, 1.5, 2.2, p.void, 0, 0).at(2.62, -0.95, 0),
    ...[-0.62, 0.62].map((z) => k.block(0.16, 0.3, 0.9, p.work, 0, 0).at(2.7, -0.85, z)),
  );
  const straps = SIDES.map((s) =>
    joined(
      k.block(0.56, 1.5, 0.14, p.cast, 0.03, 0),
      studs(
        k,
        [
          [0, 0.52],
          [0, -0.52],
        ],
        0.14,
        p.frame,
      )
        ?.turn(0, s > 0 ? 0 : 180, 0)
        .at(0, 0, s * 0.07),
    )
      .turn(0, 0, 6)
      .at(2.85, -1.75, s * 2.02),
  );
  return joined(
    case_,
    ...plates,
    ring,
    throat,
    ...(k.fine ? straps : []),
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
    k.block(long + 0.1, 0.16, wide + 0.12, p.pale, 0.04, 0).at(0, high + 0.05, 0),
    bars(k, [long - 0.3, wide - 0.3], [5, 3], 0.05, p.frame)
      .turn(-90, 0, 0)
      .at(-0.2, high + 0.2, 0),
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
    roof,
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

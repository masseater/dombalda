import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import { INK, PAPER, RED, skinned } from "./livery.ts";
import type { Chalk } from "./livery.ts";
import type { Paints } from "./paints.ts";
import { drum, SIDES } from "./parts.ts";

const FRONT = -4.35;
const MIDDLE = 5.5;
const PLAN: readonly P2[] = [
  [FRONT, 2.75],
  [-8.9, 2.75],
  [-8.95, 5.2],
  [-8.35, 7.0],
  [-7.05, 8.15],
  [FRONT, 8.35],
];

const layer = (y: number, inset: number): V3[] =>
  PLAN.map(([x, z]): V3 => {
    const share = 1 - inset / 3;
    return [FRONT + (x - FRONT) * share, y, MIDDLE + (z - MIDDLE) * share];
  });

const eyelet = (k: Kit, p: Paints, [x, y, z]: V3): Piece =>
  k.tube(
    [
      [x - 0.42, y - 0.1, z],
      [x - 0.42, y + 0.42, z],
      [x + 0.42, y + 0.42, z],
      [x + 0.42, y - 0.1, z],
    ],
    0.11,
    p.cast,
    { sides: 6, caps: false },
  );

export function ballast(k: Kit, p: Paints): Piece {
  const lobe = (side: 1 | -1) =>
    skinned(
      k,
      k.hull([layer(13.1, 0.85), layer(13.9, 0.12), layer(15.95, 0), layer(16.2, 0.1)], p.body, {
        bevel: 0.13,
        wear: 0.34,
        smooth: 40,
      }),
      { side, face: "rear", fine: 34, frame: [2.75, 13.1, 8.35, 16.2] },
      (c) => [
        c.text(side > 0 ? "解体" : "丸喰", [4.72, 14.98], 1.9, { wide: 1.0 }),
        c.tape([2.8, 13.62], [8.3, 13.62], 0.3),
        c.seam([6.86, 13.7], [6.86, 16.1]),
        c.rivets([3.0, 16.02], [6.7, 16.02], 9),
      ],
    );
  const lights = joined(
    ...(k.fine ? [14.35, 14.95, 15.55] : []).map((y) =>
      joined(
        k.block(1.5, 0.5, 0.14, p.void, 0, 0).at(0, y, 0),
        k.block(1.3, 0.34, 0.12, p.lamp, 0, 0).at(0, y, 0.08),
      ),
    ),
    !k.fine && k.block(1.3, 1.1, 0.1, p.lamp, 0, 0).at(0, 14.95, 0.08),
  )
    .turn(0, -42, 0)
    .at(-7.76, 0, 7.66);
  return joined(lobe(1), lights, lobe(-1).flip("z"), lights.copy().flip("z"));
}

interface Slab {
  tier: 0 | 1 | 2;
  side: 1 | -1;
  slip: number;
  twist: number;
  paint: keyof Paints;
  ink: string;
  draw: (chalk: Chalk, low: number) => ReturnType<Chalk["rivets"]>;
}

const chips = (c: Chalk, low: number, ink: string) =>
  [
    [3.1, 0.1, 0.5],
    [6.2, 0.92, 0.7],
    [7.4, 0.2, 0.42],
  ].map(([z = 0, y = 0, long = 0]) =>
    c.fill(
      [
        [z, low + y],
        [z + long * 0.6, low + y - 0.12],
        [z + long, low + y + 0.08],
        [z + long * 0.4, low + y + 0.16],
      ],
      ink,
    ),
  );

const SLABS = {
  slab2L: {
    tier: 0,
    side: -1,
    slip: 0.06,
    twist: 1.1,
    paint: "body",
    ink: PAPER,
    draw: (c, low) => [
      c.text("10.0 t", [4.3, low + 0.56], 0.8, { letters: "latin" }),
      c.text("つり荷の下に入るな", [6.5, low + 0.56], 0.3),
    ],
  },
  slab2R: {
    tier: 0,
    side: 1,
    slip: -0.1,
    twist: -0.6,
    paint: "deep",
    ink: PAPER,
    draw: (c, low) => [
      c.text("10.0 t", [4.3, low + 0.56], 0.8, { letters: "latin" }),
      ...c.tape([6.0, low + 0.3], [8.2, low + 0.3], 0.5),
    ],
  },
  slab3L: {
    tier: 1,
    side: -1,
    slip: 0.3,
    twist: -2.4,
    paint: "concrete",
    ink: INK,
    draw: (c, low) => [
      c.text("8.5 t", [4.1, low + 0.56], 0.86, { fill: RED, letters: "latin", turn: -3 }),
      ...c.seam([5.6, low], [5.9, low + 0.5], [5.7, low + 0.8], [6.1, low + 1.14]),
    ],
  },
  slab3R: {
    tier: 1,
    side: 1,
    slip: 0.12,
    twist: 1.7,
    paint: "body",
    ink: PAPER,
    draw: (c, low) => [
      c.text("何でも喰います", [5.05, low + 0.57], 0.56),
      ...c.rivets([7.0, low + 0.3], [8.0, low + 0.3], 3),
    ],
  },
  slab4L: {
    tier: 2,
    side: -1,
    slip: -0.05,
    twist: 1.6,
    paint: "body",
    ink: PAPER,
    draw: (c, low) => [
      c.text("10.0 t", [4.3, low + 0.56], 0.8, { letters: "latin" }),
      ...c.tape([5.9, low + 0.3], [8.2, low + 0.3], 0.5),
    ],
  },
  slab4R: {
    tier: 2,
    side: 1,
    slip: 0.16,
    twist: -1.8,
    paint: "pale",
    ink: INK,
    draw: (c, low) => [
      c.text("12.5 t", [4.4, low + 0.56], 0.8, { fill: INK, letters: "latin" }),
      c.text("最大", [6.4, low + 0.56], 0.5, { fill: RED }),
    ],
  },
} as const satisfies Record<string, Slab>;

export type SlabName = keyof typeof SLABS;
export const SLAB_NAMES = Object.keys(SLABS) as SlabName[];

const THICK = 1.14;
const FLOOR = 16.28;

export function slab(k: Kit, p: Paints, name: SlabName): Piece {
  const { tier, side, slip, twist, paint, ink, draw }: Slab = SLABS[name];
  const low = FLOOR + tier * (THICK + 0.08);
  const body = skinned(
    k,
    k.hull([layer(low, 0), layer(low + THICK, 0)], p[paint], {
      bevel: 0.13,
      wear: 0.34,
      smooth: 40,
    }),
    { side, face: "rear", fine: 34, frame: [2.75, low, 8.35, low + THICK] },
    (c) => [...draw(c, low), ...chips(c, low, ink === INK ? "rgba(60,52,44,0.5)" : "#6a4029")],
  );
  const loops = k.fine
    ? joined(eyelet(k, p, [-7.4, low + THICK, 3.7]), eyelet(k, p, [-6.0, low + THICK, 6.9]))
    : null;
  const own = joined(body, tier === 2 && loops)
    .at(-FRONT, 0, -MIDDLE)
    .turn(0, twist, 0)
    .at(FRONT + slip, 0, MIDDLE);
  return side > 0 ? own : own.flip("z");
}

export function winch(k: Kit, p: Paints): Piece {
  const [r, half] = [1.12, 1.55];
  const turns = k.fine ? 13 : 1;
  const wound = Array.from({ length: turns }, (_, i): P2[] => {
    const [from, to] = [i, i + 1].map((n) => -half + (n / turns) * half * 2) as [number, number];
    return k.fine
      ? [
          [r * 0.8, from],
          [r * 0.88, (from + to) / 2],
        ]
      : [
          [r * 0.84, from],
          [r * 0.84, to],
        ];
  }).flat();
  const roll = k
    .turn([[0, -half], ...wound, [r * 0.8, half], [0, half]], p.pipe, { sides: 16, smooth: 50 })
    .turn(90, 0, 0);
  return joined(
    roll,
    ...SIDES.map((s) => drum(k, r * 1.28, 0.2, p.pale, 20).at(0, 0, s * (half + 0.08))),
    ...SIDES.map((s) => k.fine && drum(k, r * 0.5, 0.36, p.cast, 12).at(0, 0, s * (half + 0.2))),
    ...SIDES.map((s) =>
      k
        .prism(
          [
            [-1.25, -1.7],
            [1.25, -1.7],
            [0.4, 0.42],
            [-0.4, 0.42],
          ],
          0.2,
          p.deep,
          { bevel: 0.04, wear: 0 },
        )
        .at(0, 0, s * (half + 0.42)),
    ),
  );
}

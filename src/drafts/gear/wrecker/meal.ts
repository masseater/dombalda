import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import type { Label } from "#/label/index.ts";
import type { Paints } from "./paints.ts";
import { print, SIDES } from "./parts.ts";

const DINER: Label = print(1.4, 3.4, [
  { rect: [0, 0, 1.4, 3.4], fill: "#a8231b" },
  { text: "食", at: [0.7, 0.92], size: 1.16, fill: "#f4ecd8", weight: 900 },
  { text: "堂", at: [0.7, 2.48], size: 1.16, fill: "#f4ecd8", weight: 900 },
]);

const TORN: readonly P2[] = [
  [-3.5, -0.9],
  [-2.7, -2.1],
  [-1.3, -1.8],
  [-0.3, -2.6],
  [1.3, -2.0],
  [2.5, -2.5],
  [3.7, -1.1],
  [3.2, 0.3],
  [3.9, 1.5],
  [2.5, 2.4],
  [1.1, 2.0],
  [0.1, 2.8],
  [-1.6, 2.1],
  [-2.8, 2.5],
  [-3.7, 1.1],
  [-3.0, 0.1],
];
const FLOOR: readonly P2[] = [
  [-3.1, -1.8],
  [-1.0, -2.5],
  [0.8, -2.1],
  [2.9, -2.6],
  [3.3, -0.4],
  [2.7, 1.9],
  [0.9, 2.3],
  [-0.8, 1.9],
  [-2.8, 2.5],
  [-3.4, 0.6],
];
const PANES = [-1.9, 0.1] as const;
const SILL = { half: 0.8, low: -0.85, high: 0.95 } as const;
const BARS: readonly (readonly [V3, V3])[] = [
  [
    [-3.2, 0.4, 0],
    [-1.5, 0.7, 0.5],
  ],
  [
    [-3.1, -0.6, 0.2],
    [-1.8, -0.9, -0.6],
  ],
  [
    [3.4, 0.9, 0],
    [1.7, 0.9, -0.5],
  ],
  [
    [3.3, -0.8, 0.1],
    [1.5, -1.1, 0.7],
  ],
  [
    [0.2, 2.5, 0],
    [0.5, 1.4, 0.6],
  ],
  [
    [-2.4, 2.2, 0],
    [-0.9, 1.5, -0.7],
  ],
  [
    [1.9, -2.2, 0],
    [0.8, -1.5, -0.6],
  ],
  [
    [-0.6, -2.3, 0],
    [-0.9, -1.3, 0.8],
  ],
  [
    [2.4, -1.2, 2.1],
    [1.0, -0.4, 1.3],
  ],
  [
    [-2.2, -1.2, -2.1],
    [-1.1, -0.2, -1.2],
  ],
];

const pane = (x: number): readonly P2[] => [
  [x - SILL.half, SILL.low],
  [x + SILL.half, SILL.low],
  [x + SILL.half, SILL.high],
  [x - SILL.half, SILL.high],
];

export function morsel(k: Kit, p: Paints): Piece {
  if (!k.fine)
    return joined(
      k.prism(TORN, 0.9, p.white, { bevel: 0, wear: 0 }),
      k.block(6.0, 0.34, 4.4, p.concrete, 0, 0).at(0, -1.2, 0),
      k.block(1.4, 3.4, 1.4, p.orange, 0, 0).at(2.2, 0.2, 0),
    );
  const holes = PANES.map(pane);
  const skin = (s: number) =>
    k
      .prism(
        TORN.map(([x, y], i): P2 => [x * (i % 3 ? 0.97 : 0.86), y * (i % 2 ? 0.95 : 0.85)]),
        0.1,
        p.white,
        { bevel: 0, wear: 0, holes },
      )
      .at(0, 0, s * 0.44);
  const slab = (y: number, turned: number) =>
    k
      .prism(FLOOR, 0.36, p.concrete, { bevel: 0.05, wear: 0.1, smooth: 5 })
      .turn(90, turned, 0)
      .at(0, y, 0);
  const frames = PANES.flatMap((x) => [
    k.block(SILL.half * 2, 0.1, 1.06, p.pipe, 0, 0).at(x, SILL.low, 0),
    k.block(SILL.half * 2, 0.1, 1.0, p.pipe, 0, 0).at(x, SILL.high, 0),
    k.block(0.08, SILL.high - SILL.low, 0.2, p.pipe, 0, 0).at(x, 0.05, 0.1),
  ]);
  const board = joined(
    ...SIDES.map((s) =>
      k
        .stamp(k.block(1.4, 3.4, 0.05, p.white, 0, 0), DINER)
        .at(0, 0, 0.2)
        .turn(0, s > 0 ? 0 : 180, 0),
    ),
    k.block(1.46, 3.46, 0.36, p.frame, 0, 0),
  );
  return joined(
    k.prism(TORN, 0.78, p.concrete, { bevel: 0.06, wear: 0.1, smooth: 5, holes }),
    ...SIDES.map(skin),
    slab(-1.25, 0),
    slab(1.55, 171),
    ...frames,
    ...SIDES.map((s) =>
      board
        .copy()
        .turn(0, 0, -9)
        .at(2.35, 0.1, s * 0.78),
    ),
    k.block(1.2, 0.85, 0.5, p.pale, 0.05, 0).at(-1.9, -0.7, 0.85),
    ...BARS.map(([from, to]) => {
      const out = from.map((v, i) => v + (v - to[i]!) * 0.85) as unknown as V3;
      const droop: V3 = [out[0] * 1.12, out[1] - 0.45, out[2] * 1.2];
      return k.tube([from, out, droop], 0.055, p.rust, { sides: 4 });
    }),
  );
}

const SWOLLEN = [
  [-2.2, 1.6],
  [-1.5, 2.25],
  [-0.5, 2.6],
  [0.5, 2.6],
  [1.5, 2.25],
  [2.2, 1.6],
] as const;

export function lump(k: Kit, p: Paints): Piece {
  const around = k.fine ? 14 : 7;
  const ring = (x: number, r: number, bumps: number): V3[] =>
    Array.from({ length: around }, (_, i): V3 => {
      const a = (i / around) * Math.PI * 2;
      const far = r * (1 + bumps * Math.sin(i * 2.7 + x * 1.9));
      return [x, Math.sin(a) * far * 0.94, Math.cos(a) * far * 1.02];
    });
  return joined(
    k.loft(
      SWOLLEN.map(([x, r]) => ring(x, r, 0.06)),
      p.body,
      { smooth: 50 },
    ),
    ...(k.fine ? [-1.25, 0, 1.25] : []).map((x) =>
      k.loft(
        [-0.16, 0.16].map((off) => ring(x + off, 2.52 - Math.abs(x) * 0.12, 0.06)),
        p.rubber,
        { smooth: 50, caps: false },
      ),
    ),
  );
}

export function ember(k: Kit, p: Paints): Piece {
  return k.turn(
    [
      [0, -1.35],
      [0.95, -1.0],
      [1.4, 0],
      [0.95, 1.0],
      [0, 1.35],
    ],
    p.fire,
    { sides: 12, smooth: 60 },
  );
}

export function grate(k: Kit, p: Paints): Piece {
  const [wide, high, bars] = [2.5, 2.7, k.fine ? 5 : 2];
  return joined(
    k.block(wide, high, 0.12, p.fire, 0, 0),
    ...Array.from({ length: bars }, (_, i) =>
      k
        .block(wide + 0.2, 0.16, 0.24, p.frame, 0, 0)
        .turn(-24, 0, 0)
        .at(0, ((i + 0.5) / bars - 0.5) * high, 0.12),
    ),
    ...SIDES.map((s) => k.block(0.22, high + 0.3, 0.32, p.frame, 0, 0).at(s * (wide / 2), 0, 0.06)),
  );
}

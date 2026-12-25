import { Blueprint, joined, mixed, Piece } from "#/forge/index.ts";
import type { Kit, P2, V3 } from "#/forge/index.ts";
import type { Label, Mark } from "#/label/index.ts";
import { beam } from "../gear/steel.ts";

const SIDES = [1, -1] as const;
const GAP = 0.07;

export interface CarPaints {
  body: number;
  roof: number;
  glass: number;
  dark: number;
  rubber: number;
  rim: number;
  head: number;
  tail: number;
  amber: number;
}

export interface CarShape {
  wide: number;
  sill: number;
  tyre: number;
  axles: readonly [front: number, rear: number];
  deck: readonly P2[];
  foot: readonly [front: P2, rear: P2];
  roof: readonly [front: P2, rear: P2];
  tight: number;
  posts: readonly number[];
  tail: number;
  light: number;
  doors: readonly number[];
  slide?: boolean;
  belt?: number;
}

export function carPaints(k: Kit): CarPaints {
  const body = k.paint({ color: 0xffffff, rough: 0.26, team: "first" });
  return {
    body,
    roof: body,
    glass: k.paint({ color: 0x10171a, rough: 0.05, metal: 0.35 }),
    dark: k.paint({ color: 0x17181a, rough: 0.7 }),
    rubber: k.paint({ color: 0x1b1b1b, rough: 0.92 }),
    rim: k.paint({ color: 0xa9abab, rough: 0.35, metal: 0.55 }),
    head: k.paint({ color: 0xdfe6e6, rough: 0.08, metal: 0.3 }),
    tail: k.paint({ color: 0x9c1410, rough: 0.2 }),
    amber: k.paint({ color: 0xffffff, rough: 0.25, glow: 1.4, team: "lamp" }),
  };
}

const highAt = (line: readonly P2[], x: number): number => {
  const n = line.findIndex(([at]) => at <= x);
  if (n <= 0) return line[n < 0 ? line.length - 1 : 0]![1];
  const [[ax, ay], [bx, by]] = [line[n - 1]!, line[n]!];
  return ay + ((by - ay) * (ax - x)) / (ax - bx);
};

function shell(k: Kit, shape: CarShape, paint: number): Piece {
  const { deck, axles, tyre, sill, wide } = shape;
  const [front, rear] = [deck[0]![0], deck.at(-1)![0]];
  const arch = tyre + GAP;
  const bends = [1, 0.97, 0.7, 0.26, -0.26, -0.7, -0.97, -1];
  const stops = k.fine ? axles.flatMap((x) => bends.map((s) => x + s * arch)) : [];
  const spots = [...deck.map(([x]) => x), ...stops]
    .filter((x) => x <= front && x >= rear)
    .toSorted((a, b) => b - a)
    .filter((x, n, all) => n === 0 || all[n - 1]! - x > 0.008);
  const low = (x: number): number => {
    const near = Math.min(...axles.map((at) => Math.abs(x - at)));
    if (!k.fine || near >= arch - 1e-4) return sill;
    return Math.max(sill, tyre + Math.sqrt(arch * arch - near * near));
  };
  const ring = (x: number): V3[] => {
    const [top, base] = [highAt(deck, x), low(x)];
    const high = top - base;
    const end = Math.min(1, Math.min(front - x, x - rear) / 0.6);
    const half = (wide / 2) * (1 - 0.15 * (1 - end) ** 2);
    const line: P2[] = k.fine
      ? [
          [0.84, base],
          [0.975, base + Math.min(0.09, high * 0.2)],
          [1, base + high * 0.55],
          [0.982, top - Math.min(0.1, high * 0.28)],
          [0.9, top - 0.012],
          [0.45, top + 0.02],
        ]
      : [
          [0.95, base],
          [1, base + high * 0.6],
          [0.92, top],
        ];
    const right = line.map(([z, y]): V3 => [x, y, z * half]);
    return [...right, ...right.toReversed().map(([u, y, z]): V3 => [u, y, -z])];
  };
  return k.loft(spots.map(ring), paint, { smooth: 32 });
}

const upper = (k: Kit, shape: CarShape, belt: number, paint: number): Piece =>
  shell(
    k,
    {
      ...shape,
      sill: belt,
      wide: shape.wide + 0.014,
      deck: shape.deck.filter(([, y]) => y > belt).map(([x, y]): P2 => [x, y + 0.008]),
    },
    paint,
  );

function cabin(k: Kit, shape: CarShape, p: CarPaints): Piece {
  const { foot, roof, tight, posts, tail } = shape;
  const half = (shape.wide / 2) * 0.94;
  const ring = ([a, b]: readonly [P2, P2], w: number, grow: number, up = 0): V3[] => {
    const line: P2[] = [
      [a[0] + 0.05 + grow, 0],
      [a[0] + 0.02 + grow, w * 0.55],
      [a[0] - 0.1 + grow * 0.5, w + grow],
      [b[0] + 0.08 - grow * 0.5, w + grow],
      [b[0] - 0.02 - grow, w * 0.55],
      [b[0] - 0.04 - grow, 0],
    ];
    const spot = ([x, z]: P2): V3 => [
      x,
      a[1] + ((b[1] - a[1]) * (a[0] - x)) / (a[0] - b[0]) + up,
      z,
    ];
    const back = line.slice(1, -1).toReversed();
    return [...line.map(spot), ...back.map(([x, z]) => spot([x, -z]))];
  };
  const [low, high] = [half, half - tight];
  const lid = [
    ring(roof, high, 0.015, -0.06),
    ring(roof, high, 0.02, -0.01),
    ring(roof, high * 0.9, -0.05, 0.035),
  ];
  const post = (share: number, wide: number, s: 1 | -1, paint: number): Piece => {
    const at = (line: readonly [P2, P2], w: number): V3 => {
      const [front, rear] = [line[0][0] - 0.1, line[1][0] + 0.08];
      const x = front + (rear - front) * share;
      const y = line[0][1] + (line[1][1] - line[0][1]) * share;
      return [x, y, w * s];
    };
    const [from, to] = [at(foot, low + 0.004), at(roof, high + 0.004)];
    return beam(from, to, [0, 0, s], { wide, deep: 0.03, paint });
  };
  return joined(
    k.loft([ring(foot, low, 0), ring(roof, high, 0)], p.glass, { smooth: 20, caps: false }),
    k.loft(k.fine ? lid : [lid[0]!, lid[2]!], p.roof, { smooth: 30 }),
    ...SIDES.flatMap((s) => [
      post(0, 0.075, s, p.roof),
      post(1, tail, s, p.roof),
      ...posts.map((share) => k.fine && post(share, 0.09, s, p.dark)),
    ]),
  );
}

export function carWheel(k: Kit, p: CarPaints, r: number, wide: number, s: 1 | -1): Piece {
  const h = wide / 2;
  const tyre: P2[] = k.fine
    ? [
        [r * 0.66, -h],
        [r * 0.96, -h],
        [r, -h * 0.6],
        [r, h * 0.6],
        [r * 0.96, h],
        [r * 0.66, h],
      ]
    : [
        [r, -h],
        [r, h],
        [0, h],
      ];
  const rim: P2[] = [
    [r * 0.67, h * 0.96],
    [r * 0.6, h * 0.74],
    [r * 0.2, h * 0.8],
    [0, h * 0.9],
  ];
  return joined(
    k.turn(tyre, p.rubber, { sides: 14, smooth: 40 }),
    k.fine && k.turn(rim, p.rim, { sides: 10, smooth: 20 }),
  ).turn(s * 90, 0, 0);
}

export function seams(shape: CarShape): Label {
  const [front, rear] = [shape.deck[0]![0], shape.deck.at(-1)![0]];
  const top = Math.max(...shape.deck.map(([, y]) => y)) + 0.02;
  const [long, high] = [front - rear, top - shape.sill];
  const at = (x: number, y: number): P2 => [x - rear, top - y];
  const ink = "rgba(8,9,11,0.8)";
  const lines = shape.doors.map((x): Mark => {
    const [u, v] = at(x, top - 0.02);
    return { path: `M${u} ${v} L${u} ${high - 0.13}`, line: ink, width: 0.022 };
  });
  const [first, last] = [shape.doors[0]!, shape.doors.at(-1)!];
  const [low, high1] = [at(last, shape.sill + 0.13), at(first, shape.sill + 0.13)];
  const handles = shape.doors.slice(1).map((x): Mark => {
    const [u, v] = at(x + 0.07, top - 0.16);
    return { rect: [u, v, 0.17, 0.035], fill: "rgba(12,13,15,0.85)" };
  });
  const [r, y] = at(last - 0.1, top - 0.2);
  return {
    wide: long,
    high,
    fine: 90,
    marks: [
      ...lines,
      ...handles,
      { path: `M${low[0]} ${low[1]} L${high1[0]} ${high1[1]}`, line: ink, width: 0.02 },
      ...(shape.slide
        ? [{ path: `M${r} ${y} L${r - 0.8} ${y}`, line: ink, width: 0.018 } as const]
        : []),
      { rect: [0.5, high - 0.09, long - 1, 0.09], fill: "rgba(14,15,17,0.9)" },
    ],
  };
}

export function plateOf(kana: string, number: string, fill = "#f1f1ec", ink = "#1f5b3a"): Label {
  return {
    wide: 0.33,
    high: 0.165,
    fine: 100,
    marks: [
      { rect: [0, 0, 0.33, 0.165], fill },
      { text: "汐見 500", at: [0.165, 0.038], size: 0.045, fill: ink },
      { text: `${kana} ${number}`, at: [0.165, 0.108], size: 0.074, fill: ink },
    ],
  };
}

function trimmed(k: Kit, shape: CarShape, p: CarPaints, plate: Label): Piece {
  const { deck, wide, light, sill } = shape;
  const [front, rear] = [deck[0]![0], deck.at(-1)![0]];
  const half = wide / 2;
  const box = (size: V3, spot: V3, paint: number, bevel = 0.02) =>
    k.block(...size, paint, bevel, 0).at(...spot);
  const lamps = SIDES.flatMap((s) => [
    box([0.16, 0.13, half * 0.42], [front - 0.1, light, s * half * 0.68], p.head).turn(0, 0, 0),
    box([0.12, 0.2, half * 0.3], [rear + 0.05, light + 0.12, s * half * 0.74], p.tail),
    box([0.07, 0.07, 0.12], [front - 0.06, light - 0.17, s * half * 0.7], p.amber),
    box([0.07, 0.07, 0.12], [rear + 0.03, light - 0.03, s * half * 0.74], p.amber),
  ]);
  const under = box([front - rear - 0.7, 0.3, wide * 0.62], [0, sill + 0.14, 0], p.dark, 0);
  if (!k.fine) return joined(...lamps, under);
  return joined(
    ...lamps,
    under,
    box([0.05, 0.09, half * 0.9], [front - 0.02, light, 0], p.dark),
    box([0.06, 0.19, half * 1.52], [front + 0.004, sill + 0.13, 0], p.dark),
    box([0.06, 0.2, half * 1.6], [rear - 0.004, sill + 0.12, 0], p.dark),
    k
      .plate(plate)
      .turn(0, 90, 0)
      .at(front + 0.036, light - 0.14, 0),
    k
      .plate(plate)
      .turn(0, -90, 0)
      .at(rear - 0.03, light + 0.02, 0),
    ...SIDES.flatMap((s) => {
      const [x, y] = [shape.foot[0][0] - 0.24, shape.foot[0][1] + 0.1];
      return [
        box([0.12, 0.13, 0.17], [x, y, s * (half + 0.06)], p.body, 0.03),
        beam([x, y - 0.03, s * (half - 0.08)], [x, y - 0.03, s * half], [0, 1, 0], {
          wide: 0.05,
          paint: p.dark,
        }),
      ];
    }),
    ...wipers(shape, p),
  );
}

function wipers({ foot, roof }: CarShape, p: CarPaints): Piece[] {
  const [low, high]: [V3, V3] = [
    [foot[0][0] + 0.07, foot[0][1] + 0.01, 0],
    [roof[0][0] + 0.07, roof[0][1], 0],
  ];
  const tip = mixed(low, high, 0.42);
  return [0.44, -0.1].map((z) =>
    beam([low[0], low[1], z], [tip[0] + 0.01, tip[1], z - 0.34], [1, 0.4, 0], {
      wide: 0.02,
      paint: p.dark,
    }),
  );
}

export function car(k: Kit, shape: CarShape, p: CarPaints, plate: Label): Piece {
  const body = shell(k, shape, p.body);
  const { axles, tyre, wide } = shape;
  const thick = 0.19;
  return joined(
    k.fine ? k.stamp(body, seams(shape)) : body,
    shape.belt ? upper(k, shape, shape.belt, p.roof) : null,
    cabin(k, shape, p),
    trimmed(k, shape, p, plate),
    ...axles.flatMap((x) =>
      SIDES.map((s) =>
        carWheel(k, p, tyre, thick, s).at(x, tyre, s * (wide / 2 - thick / 2 - 0.02)),
      ),
    ),
  );
}

export const SALOON: CarShape = {
  wide: 1.78,
  sill: 0.19,
  tyre: 0.32,
  axles: [1.4, -1.36],
  deck: [
    [2.32, 0.5],
    [2.28, 0.68],
    [2.02, 0.79],
    [1.05, 0.93],
    [-1.55, 0.98],
    [-2.24, 0.99],
    [-2.33, 0.72],
  ],
  foot: [
    [1.06, 0.92],
    [-1.78, 0.98],
  ],
  roof: [
    [0.22, 1.42],
    [-0.94, 1.42],
  ],
  tight: 0.16,
  posts: [0.5],
  tail: 0.1,
  light: 0.64,
  doors: [0.78, -0.26, -1.16],
};

export function parked(id: string, k: Kit, wear = 0.02): Blueprint {
  const b = new Blueprint(id, k);
  b.wear = wear;
  b.shading = { rounds: 0, far: 0.6, rays: 24 };
  return b;
}

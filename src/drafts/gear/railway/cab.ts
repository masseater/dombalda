import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import { aisle } from "./aisle.ts";
import { flank, SHELL } from "./coach.ts";
import { coupler, hose } from "./coupler.ts";
import { railPaints } from "./paints.ts";

export const CAB = {
  rear: 0.85,
  split: 3.7,
  nose: 10,
  upper: [3.7, 2.2, 0] as V3,
  lower: [3.4, -1.0, 0] as V3,
  drum: [8.82, 2.12, 0] as V3,
};

const FLAT = { bevel: 0, wear: 0 };
const PLAN: readonly P2[] = [
  [2.4, -0.95],
  [2.28, -0.5],
  [1.9, -0.22],
  [1.1, -0.05],
  [0, 0],
  [-1.1, -0.05],
  [-1.9, -0.22],
  [-2.28, -0.5],
  [-2.4, -0.95],
];

const row = (x: number, y: number, tight = 1): V3[] =>
  PLAN.map(([z, back]): V3 => [x + back, y, z * tight]);

const rect = (x0: number, x1: number, y0: number, y1: number): P2[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

function sheet(k: Kit, rows: readonly V3[][], paint: number): Piece {
  return k.loft(rows, paint, { closed: false, caps: false, smooth: 35 });
}

interface Fangs {
  from: V3;
  to: V3;
  count: number;
  long: readonly [number, number];
  down: boolean;
}

function fangs(k: Kit, { from, to, count, long, down }: Fangs): Piece {
  const { torn } = railPaints(k);
  const way = down ? -1 : 1;
  const far = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const step = far / count;
  const turn = (-Math.atan2(to[2] - from[2], to[0] - from[0]) * 180) / Math.PI;
  const all: Piece[] = [];
  for (let n = 0; n < count; n++) {
    const s = (n + 0.5) / count;
    const high = long[0] + (long[1] - long[0]) * k.dice();
    const wide = step * (0.4 + k.dice() * 0.14);
    const lean = (k.dice() - 0.5) * wide * 0.8;
    const ring = (y: number, half: number, deep: number, x = 0): V3[] => [
      [x - half, y, deep],
      [x + half, y, deep],
      [x + half * 0.9, y, -deep],
      [x - half * 0.9, y, -deep],
    ];
    const tooth = k.loft(
      [
        ring(-0.15 * way, wide, 0.1),
        ring(high * 0.45 * way, wide * 0.68, 0.09, lean * 0.3),
        ring(high * way, 0.02, 0.02, lean),
      ],
      torn,
      { smooth: 5, caps: false },
    );
    all.push(
      tooth
        .turn(0, turn, 0)
        .at(
          from[0] + (to[0] - from[0]) * s,
          from[1] + (to[1] - from[1]) * s,
          from[2] + (to[2] - from[2]) * s,
        ),
    );
  }
  return joined(...all);
}

function leafFang(k: Kit): Piece {
  const p = railPaints(k);
  const outline: P2[] = [
    [-0.36, 0.2],
    [0.36, 0.2],
    [0.36, -0.75],
    [0.3, -1.45],
    [0.02, -1.05],
    [-0.36, -0.72],
  ];
  const seal: P2[] = [
    [0.36, 0.2],
    [0.43, 0.2],
    [0.43, -0.8],
    [0.3, -1.45],
    [0.36, -0.75],
  ];
  const holes: P2[][] = [
    [
      [-0.2, 0.1],
      [0.18, 0.1],
      [0.18, -0.6],
      [-0.2, -0.52],
    ],
  ];
  return joined(
    k.prism(outline, 0.1, p.first, { ...FLAT, smooth: 5, holes }),
    k.fine && k.prism(seal, 0.13, p.rubber, FLAT),
  );
}

function eye(k: Kit): Piece {
  const p = railPaints(k);
  const lens = (radius: number): P2[] => [
    [radius, 0],
    [radius * 0.92, 0.12],
    [radius * 0.5, 0.2],
    [0, 0.22],
  ];
  const lamp = (y: number, z: number, radius: number, paint: number) =>
    joined(
      k.turn(lens(radius), paint, { sides: 16 }).turn(0, 0, -90),
      k.fine &&
        k
          .turn(
            [
              [radius + 0.08, 0],
              [radius + 0.08, 0.26],
              [radius, 0.24],
            ],
            p.tread,
            { sides: 16 },
          )
          .turn(0, 0, -90),
    ).at(0, y, z);
  const pod: readonly P2[] = [
    [0.36, -0.5],
    [0.6, -0.1],
    [0.6, 0.16],
    [0.5, 0.16],
  ];
  const temple = joined(
    lamp(0, 0, 0.5, p.lamp),
    k.turn(pod, p.trim, { sides: 14 }).turn(0, 0, -90),
    k.block(1.7, 0.2, 0.34, p.trim, 0, 0).turn(0, 0, -14).at(-0.35, 0.62, 0),
  )
    .turn(0, -58, 0)
    .at(-0.62, 0.8, 2.36);
  const across = (outline: P2[], depth: number, paint: number, wear = 0) =>
    k.prism(outline, depth, paint, { bevel: 0, wear, smooth: 10 }).turn(0, 90, 0).flip("z");
  const socket: P2[] = [
    [0.5, 0.3],
    [2.12, 0.42],
    [2.3, 1.3],
    [0.62, 0.86],
  ];
  const brow: P2[] = [
    [0.36, 0.72],
    [0.6, 0.66],
    [1.3, 0.82],
    [2.2, 1.06],
    [2.36, 1.44],
    [1.2, 1.2],
    [0.5, 1.02],
  ];
  const lid: P2[] = [
    [0.7, 0.2],
    [2.26, 0.2],
    [2.3, 0.62],
    [1.9, 0.44],
    [1.1, 0.34],
  ];
  return joined(
    across(socket, 0.12, p.grime).at(-0.12, 0, 0),
    lamp(0.78, 1.66, 0.46, p.lamp),
    lamp(0.6, 0.92, 0.25, p.beam),
    k.fine && k.rod([0.3, 0.34, 1.6], [0.3, 1.2, 1.74], 0.05, p.trim, 5),
    temple,
    across(brow, 0.62, p.trim, 0.1).at(0.16, 0, 0),
    across(lid, 0.4, p.first, 0.1).at(0.14, 0, 0),
  );
}

export function skull(k: Kit): Piece {
  const p = railPaints(k);
  const long = CAB.split - CAB.rear - SHELL.fold;
  const bays = [
    { wide: 0.5, glass: "dark" },
    { wide: 1.4, glass: "lit", door: true },
    { wide: long - 1.9, glass: "dark" },
  ] as const;
  const x = CAB.rear + SHELL.fold + long / 2;
  const own = flank(k, bays, "ribbed").at(x, 0, 0);
  const back = k.block(0.12, 2.9, 4.2, p.wall, 0, 0).at(CAB.rear + 0.5, 0.15, 0);
  if (!k.fine)
    return joined(
      k.block(long, 3.05, 4.76, p.steel, 0, 0).at(x, 0.09, 0),
      own,
      own.copy().flip("z"),
    );
  const marker = (s: number) =>
    joined(
      k.block(0.34, 0.42, 0.62, p.trim, 0, 0),
      k
        .turn(
          [
            [0.17, 0],
            [0.1, 0.07],
            [0, 0.09],
          ],
          p.lamp,
          { sides: 9 },
        )
        .turn(0, 0, 90)
        .at(-0.17, 0, 0),
    ).at(CAB.rear + 0.7, 1.86, s * 1.72);
  return joined(
    own,
    own.copy().flip("z"),
    back,
    marker(1),
    marker(-1),
    k.block(long + 0.4, 0.16, 4.3, p.floor, 0, 0).at(x, SHELL.floor + 0.1, 0),
    aisle(k)
      .turn(0, 90, 0)
      .at(CAB.rear + 0.58, 0.16, 0),
    k.block(1.6, 0.05, 0.5, p.beam, 0, 0).at(x, 1.62, 0),
  );
}

const lidOf = (x: number, high: number): V3[] => {
  const line: readonly P2[] = [
    [2.4, 0],
    [2.35, 0.24],
    [2.2, 0.42],
    [1.9, 0.56],
    [1.2, 0.72],
    [0, 0.8],
  ];
  const half = line.map(([z, y]): V3 => [x, 1.62 + y * high, z]);
  return [
    ...half,
    ...half
      .slice(0, -1)
      .toReversed()
      .map(([a, y, z]): V3 => [a, y, -z]),
  ];
};

function pier(k: Kit, x0: number, x1: number, glass: "lit" | "dark"): Piece {
  const p = railPaints(k);
  const [wide, tall] = [x1 - x0, 1.3];
  const [a, b] = [wide / 2 - 0.2, 0.5];
  return joined(
    k.prism(rect(-wide / 2, wide / 2, -tall / 2, tall / 2), 0.12, p.steel, {
      ...FLAT,
      holes: [rect(-a, a, -b, b)],
    }),
    k.panel(a * 2, b * 2, glass === "lit" ? p.pane : p.glass),
  ).at((x0 + x1) / 2, 0.57, SHELL.half - 0.06);
}

function strap(k: Kit): Piece {
  const p = railPaints(k);
  const ring = Array.from({ length: 6 }, (_, n): V3 => {
    const a = (n / 5) * Math.PI * 2 + 0.3;
    return [Math.cos(a) * 0.19, -0.74 + Math.sin(a) * 0.19, 0];
  });
  return joined(
    k.block(0.07, 0.56, 0.04, p.wall, 0, 0).at(0, -0.28, 0),
    k.tube(ring, 0.045, p.second, { sides: 3, caps: false }),
  );
}

function signBox(k: Kit): Piece {
  const p = railPaints(k);
  const [x, y] = [CAB.drum[0], CAB.drum[1]];
  const [front, wide] = [x + 0.72, 1.62];
  const face = k
    .prism(rect(-wide, wide, -0.56, 0.6), 0.14, p.trim, {
      ...FLAT,
      holes: [rect(-1.32, 1.32, -0.33, 0.33)],
    })
    .turn(0, 90, 0)
    .at(front, y, 0);
  const cheek = k.prism(rect(-0.75, 0.75, -0.56, 0.6), 0.12, p.trim, FLAT);
  return joined(
    face,
    cheek.copy().at(front - 0.75, y, wide - 0.06),
    cheek.at(front - 0.75, y, -wide + 0.06),
    k
      .block(1.9, 0.14, wide * 2 + 0.14, p.first, 0, 0)
      .turn(0, 0, -4)
      .at(front - 0.66, y + 0.66, 0),
    k.fine && k.block(0.12, 0.05, 2.7, p.tread, 0, 0).at(front + 0.05, y - 0.37, 0),
  );
}

export function upperJaw(k: Kit): Piece {
  const p = railPaints(k);
  const { split, nose } = CAB;
  const z = SHELL.half;
  const end = nose - 0.98;
  const [long, middle] = [end - split, (split + end) / 2];
  const cheek = joined(
    pier(k, split + 0.12, 5.7, "lit"),
    pier(k, 7.22, 7.95, "dark"),
    pier(k, 8.0, end, "dark"),
    leafFang(k).at(6.1, 0.55, z - 0.1),
    leafFang(k)
      .flip("x")
      .at(6.82, 0.55, z - 0.02),
    k.block(long, 0.42, 0.14, p.first, 0, 0).at(middle, 1.41, z - 0.05),
    k.block(long, 0.16, 0.16, p.first, 0, 0).at(middle, -0.1, z - 0.05),
    k.fine && k.block(long, 0.07, 0.12, p.trim, 0, 0).at(middle, 1.64, z + 0.03),
    k.fine &&
      fangs(k, {
        from: [split + 0.3, -0.18, z - 0.07],
        to: [5.6, -0.18, z - 0.07],
        count: 4,
        long: [0.28, 0.62],
        down: true,
      }),
    fangs(k, {
      from: [7.3, -0.18, z - 0.07],
      to: [9.0, -0.18, z - 0.07],
      count: 3,
      long: [0.6, 1.1],
      down: true,
    }),
  );
  const lid = k.loft([lidOf(split, 1), lidOf(8.3, 1), lidOf(9.0, 0.8)], p.second, {
    smooth: 32,
    caps: !k.fine,
  });
  const face = joined(
    sheet(k, [row(nose, -0.2), row(nose + 0.02, 0.28)], p.first),
    sheet(k, [row(nose + 0.02, 0.28), row(nose - 0.5, 1.5, 0.99)], p.glass),
    sheet(k, [row(nose - 0.5, 1.5, 0.99), row(nose - 0.62, 1.64, 0.985)], p.first),
    sheet(k, [row(nose - 0.62, 1.64, 0.985), row(nose - 0.98, 2.2, 0.94)], p.trim),
  );
  const cabin = joined(
    ...[-1, 1].map((s) => k.block(4.4, 0.05, 0.3, p.beam, 0, 0).at(6.2, 1.6, s * 0.55)),
    k.block(5, 0.06, 3.9, p.wall, 0, 0).at(6.3, 1.66, 0),
    ...Array.from({ length: 10 }, (_, n) =>
      strap(k).at(4.5 + (n >> 1) * 0.8, 1.5, n % 2 ? 1.05 : -1.05),
    ),
    k.block(1.9, 2.0, 0.08, p.wall, 0, 0).at(split - 0.8, 0.9, 2.16),
    k.block(1.9, 2.0, 0.08, p.wall, 0, 0).at(split - 0.8, 0.9, -2.16),
  );
  return joined(
    cheek,
    cheek.copy().flip("z"),
    lid,
    face,
    signBox(k),
    eye(k).at(nose - 0.24, 0, 0),
    eye(k)
      .flip("z")
      .at(nose - 0.24, 0, 0),
    k.fine && cabin,
    fangs(k, {
      from: [nose - 0.35, -0.24, 1.9],
      to: [nose - 0.35, -0.24, -1.9],
      count: 6,
      long: [0.6, 1.35],
      down: true,
    }),
    k.block(0.5, 0.2, 3.4, p.trim, 0, 0).at(nose - 0.35, -0.12, 0),
  );
}

function skirt(k: Kit): Piece {
  const p = railPaints(k);
  const slats = [-3, -2, -1, 0, 1, 2, 3].map((n) => {
    const outline: P2[] = [
      [-0.27, 0],
      [0.27, 0],
      [0.22, -0.72],
      [0.02 + n * 0.02, -1.12 + Math.abs(n) * 0.1],
      [-0.22, -0.7],
    ];
    return k
      .prism(outline, 0.12, n % 2 ? p.frame : p.first, { bevel: 0, wear: 0.05, smooth: 5 })
      .turn(0, 90, 0)
      .turn(0, n * -7, 9)
      .at(CAB.nose - 0.35 - Math.abs(n) * 0.16, -1.5, -n * 0.62);
  });
  return joined(...slats);
}

export function lowerJaw(k: Kit): Piece {
  const p = railPaints(k);
  const { split, nose } = CAB;
  const z = SHELL.half;
  const [from, to] = [split - 0.1, nose - 0.92];
  const [middle, long] = [(from + to) / 2, to - from];
  const cheek = joined(
    k.fine
      ? k
          .corrugated(0.62, long, p.ribbed, 0.24, 0.07)
          .turn(0, 0, 90)
          .at(middle, -0.9, z - 0.03)
      : k.panel(long, 0.62, p.steel).at(middle, -0.9, z),
    k.block(long, 0.24, 0.2, p.steel, 0, 0).at(middle, -1.33, z - 0.12),
    k.block(long, 0.18, 0.14, p.first, 0, 0).at(middle, -0.56, z - 0.06),
    k.fine &&
      k
        .panel(long, 0.86, p.wall)
        .turn(0, 180, 0)
        .at(middle, -0.95, z - 0.14),
    fangs(k, {
      from: [from + 0.6, -0.48, z - 0.12],
      to: [to, -0.48, z - 0.12],
      count: k.fine ? 8 : 4,
      long: [0.35, 0.85],
      down: false,
    }),
    k.fine && k.block(4.2, 0.36, 0.8, p.seat, 0, 0).at(5.8, -0.98, z - 0.66),
    k.fine && k.block(4.2, 0.5, 0.22, p.seat, 0, 0).at(5.8, -0.72, z - 0.34),
    ...[4.0, 5.6, 7.6].map(
      (x) => k.fine && k.rod([x, -1.3, 1.3], [x, -0.2, 1.3], 0.045, p.tread, 5),
    ),
  );
  return joined(
    cheek,
    cheek.copy().flip("z"),
    k.block(long + 0.6, 0.18, 4.4, p.floor, 0, 0).at(middle + 0.2, -1.36, 0),
    k.fine && k.panel(4.4, 0.9, p.mark).turn(-90, 0, 0).at(5.9, -1.25, 0),
    sheet(k, [row(nose + 0.05, -1.46), row(nose + 0.1, -0.95), row(nose + 0.02, -0.5)], p.first),
    ...[0, 1, 2].map(
      (n) => k.fine && k.block(0.18, 0.07, 3.0, p.steel, 0, 0).at(nose + 0.05, -1.32 + n * 0.18, 0),
    ),
    fangs(k, {
      from: [nose - 0.3, -0.52, 2.0],
      to: [nose - 0.3, -0.52, -2.0],
      count: 7,
      long: [0.5, 1.1],
      down: false,
    }),
    k.block(0.7, 0.62, 2.6, p.trim, 0, 0).at(nose - 0.95, -0.95, 0),
    skirt(k),
    coupler(k)
      .grow(1.15)
      .at(nose + 0.1, -1.7, 0),
    ...[-1, 1].flatMap((s) => [
      k.block(0.1, 0.16, 0.5, p.lamp, 0, 0).at(nose - 0.12, -0.78, s * 1.86),
      k.fine &&
        hose(k, {
          from: [nose - 0.3, -1.6, s * 0.95],
          to: [nose + 0.1, -2.7, s * 1.05],
          sag: 0.4,
          radius: 0.07,
        }),
    ]),
  );
}

export function drum(k: Kit, words: readonly string[]): Piece {
  const p = railPaints(k);
  const [wide, high] = [2.6, 0.62];
  const apothem = high / 2 / Math.tan(Math.PI / words.length);
  const paper = [
    { back: "#f4f1e8", ink: "#16202a" },
    { back: "#c3272b", ink: "#ffffff" },
    { back: "#e07b1c", ink: "#ffffff" },
    { back: "#1f6d4a", ink: "#ffffff" },
    { back: "#1b1d20", ink: "#f4f1e8" },
    { back: "#f0c419", ink: "#16181b" },
  ];
  const lit = k.paint({ color: 0xffffff, rough: 0.5, glow: 0.85 });
  const faces = words.map((text, n) => {
    const { back, ink } = paper[n % paper.length]!;
    const marks = [
      { rect: [0, 0, wide, high], fill: back },
      { text, at: [wide / 2, high / 2], size: 0.54, fill: ink, weight: 900 },
    ] as const;
    return k
      .stamp(k.panel(wide, high, lit), { wide, high, marks, fine: 100 })
      .turn(0, 90, 0)
      .at(apothem, 0, 0)
      .turn(0, 0, (n * 360) / words.length);
  });
  return joined(...faces, k.rod([0, 0, -1.36], [0, 0, 1.36], 0.12, p.iron, 6));
}

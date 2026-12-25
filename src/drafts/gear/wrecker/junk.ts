import { joined, Piece } from "#/forge/index.ts";
import type { Kit, P2, V3 } from "#/forge/index.ts";
import type { Label } from "#/label/index.ts";
import { skinned } from "./livery.ts";
import type { Paints } from "./paints.ts";
import { drum, hbeam, SIDES, striped } from "./parts.ts";
import { CLOSED, GUIDE, KEEP_OUT, SAFETY, SORRY, WRECKING } from "./signs.ts";

const shard = (k: Kit, line: readonly P2[], paint: number, thick = 0.12): Piece =>
  k.prism(line, thick, paint, { bevel: 0.035, wear: 0 });

const board = (k: Kit, p: Paints, label: Label, line?: readonly P2[]): Piece => {
  const face = line
    ? k.prism(line, 0.05, p.white, { bevel: 0, wear: 0 })
    : k.block(label.wide, label.high, 0.05, p.white, 0, 0);
  const back = line
    ? k.prism(line, 0.05, p.pipe, { bevel: 0, wear: 0 })
    : k.block(label.wide, label.high, 0.05, p.pipe, 0, 0);
  return joined(k.stamp(face, label).at(0, 0, 0.03), k.fine && back.at(0, 0, -0.03));
};

const bothSides = (k: Kit, p: Paints, label: Label, line?: readonly P2[]): Piece => {
  const face = board(k, p, label, line);
  return joined(face, face.copy().turn(0, 180, 0).at(0, 0, -0.1));
};

const upright = (k: Kit, long: number, size: number, paint: number): Piece =>
  hbeam(k, long, size, size * 0.86, paint)
    .at(long / 2, 0, 0)
    .turn(0, 0, 90);

export function finC(k: Kit, p: Paints): Piece {
  const torn: P2[] = [
    [-2.2, -0.85],
    [1.5, -0.85],
    [2.0, -0.42],
    [1.62, -0.05],
    [2.2, 0.85],
    [-1.55, 0.85],
    [-2.2, 0.35],
  ];
  const blade = shard(
    k,
    [
      [-1.6, -0.4],
      [1.9, -0.4],
      [1.65, 1.7],
      [0.75, 2.3],
      [0.55, 3.9],
      [-0.75, 5.9],
      [-0.85, 4.2],
      [-1.45, 3.6],
      [-1.2, 2.1],
    ],
    p.body,
    0.2,
  );
  const spine = joined(
    upright(k, 3.7, 0.62, p.rust),
    k.fine && upright(k, 2.2, 0.62, p.rust).turn(0, 0, 19).at(0, 3.62, 0),
  );
  return joined(
    spine.at(0.2, 0, -0.3),
    blade,
    bothSides(k, p, WRECKING, torn).turn(0, 0, -13).at(0.1, 2.6, 0.3),
  );
}

export function finB(k: Kit, p: Paints): Piece {
  const torn: P2[] = [
    [-1.8, -1.2],
    [1.8, -1.2],
    [1.8, 0.55],
    [1.05, 1.2],
    [-0.9, 1.2],
    [-1.25, 0.7],
    [-1.8, 0.62],
  ];
  return joined(
    k.tube(
      [
        [0, -0.4, 0],
        [0, 2.0, 0],
        [-0.25, 3.2, 0.05],
        [-0.95, 4.5, 0.1],
      ],
      0.17,
      p.pipe,
      { sides: 9 },
    ),
    bothSides(k, p, GUIDE, torn).turn(0, 0, 11).at(-0.2, 2.75, 0.26),
    shard(
      k,
      [
        [-1.1, -0.4],
        [1.3, -0.4],
        [0.95, 1.1],
        [0.2, 1.5],
        [-0.25, 3.0],
        [-1.05, 1.9],
      ],
      p.cast,
    ).at(0, 0, -0.25),
  );
}

export function finA(k: Kit, p: Paints): Piece {
  return joined(
    shard(
      k,
      [
        [-1.2, -0.5],
        [1.35, -0.5],
        [1.2, 1.0],
        [0.45, 1.5],
        [0.1, 3.1],
        [-0.55, 2.0],
        [-1.0, 1.75],
      ],
      p.body,
    ),
    upright(k, 2.5, 0.42, p.rust).turn(0, 0, 9).at(0.35, -0.4, 0.3),
    bothSides(k, p, CLOSED).turn(0, 0, 17).at(-0.35, 1.55, 0.2),
  );
}

export function finD(k: Kit, p: Paints): Piece {
  return joined(
    shard(
      k,
      [
        [-1.4, -0.4],
        [1.6, -0.4],
        [1.0, 0.9],
        [0.3, 1.2],
        [-0.35, 3.0],
        [-0.9, 1.7],
        [-1.45, 1.3],
      ],
      p.cast,
    ),
    k.rod([0.5, -0.3, 0.2], [-0.5, 2.7, 0.2], 0.1, p.pipe, 6),
    striped(k, 2.5, 0.42, 0.08, p.yellow).turn(0, 0, 14).at(-0.1, 1.35, 0.3),
  );
}

export function scaffold(k: Kit, p: Paints): Piece {
  const [low, high, x0, x1] = [14.5, 20.7, -3.3, 4.0];
  const posts = [0, 1, 2, 3].map((i) => x0 + ((x1 - x0) * i) / 3);
  const tall = [0.35, 0, 0.75, 0.2];
  const tube = (from: V3, to: V3) => k.rod(from, to, 0.075, p.pipe, 6);
  return joined(
    ...posts.map((x, i) => tube([x, low, 5.95], [x, high + tall[i]!, 5.95])),
    ...[16.4, 18.4, 20.4].map((y, i) => tube([x0 - 0.5, y, 6.06], [x1 + 0.3 + i * 0.25, y, 6.06])),
    ...(k.fine
      ? [
          tube([posts[0]!, 16.5, 5.88], [posts[2]!, 20.5, 5.88]),
          ...posts.map((x) => tube([x, 18.4, 4.2], [x, 18.4, 6.3])),
        ]
      : []),
    ...[0, 1, 2].map((i) =>
      k.block(2.3, 0.08, 0.5, p.wood, 0, 0).at(posts[i]! + 1.2, 18.52 + (i % 2) * 0.07, 5.5),
    ),
  );
}

export const FOLD = 1.5;

const GREEN = "#11663b";
const CLOTH = "#c3cacb";
const DUST = "rgba(92,78,60,0.4)";
const TORN = [0.1, 0.5, 0.12, 0.35, 0.95, 0.3, 0.05, 0.42, 0.16, 0.7, 1.15, 0.85, 1.3] as const;

function drape(u: number, v: number): V3 {
  const loose = 0.35 + v * 0.3;
  const pleat = Math.sin(u * 21 + v * 0.5) * 0.13 + Math.sin(u * 9.2 + 1 - v * 0.7) * 0.2;
  const sag = 0.2 * Math.abs(Math.sin(u * Math.PI * 3)) * Math.max(0, 1 - v * 0.8);
  return [(u - 0.5) * 7.4 * (1 - v * 0.025), -v * FOLD - sag, pleat * loose + v * 0.05];
}

const bulge = (u: number, v: number): V3 => {
  const tip = 0.01;
  const [a, b, c, d] = [drape(u - tip, v), drape(u + tip, v), drape(u, v - tip), drape(u, v + tip)];
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [vx, vy, vz] = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
  const n: V3 = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const long = Math.hypot(...n);
  return [n[0] / long, n[1] / long, n[2] / long];
};

export function sheet(k: Kit, p: Paints, row: 0 | 1 | 2): Piece {
  const bends = k.fine ? 24 : 6;
  const steps = k.fine ? 2 : 1;
  const cloth = new Piece();
  for (const side of SIDES) {
    const grid = Array.from({ length: steps + 1 }, (_, i) =>
      Array.from({ length: bends + 1 }, (_each, j): number => {
        const u = j / bends;
        const last = row === 2 && i === steps ? TORN[Math.round(u * 12)]! * 0.8 : 0;
        const v = row + i / steps - last / FOLD;
        const [x, y, z] = drape(u, v);
        const [nx, ny, nz] = bulge(u, v);
        return cloth.point(
          [x, y + row * FOLD, z + side * 0.02],
          [nx * side, ny * side, nz * side],
          p.cloth,
        );
      }),
    );
    for (let i = 0; i < steps; i++)
      for (let j = 0; j < bends; j++)
        cloth.quad(
          grid[i]![j]!,
          grid[i]![j + 1]!,
          grid[i + 1]![j + 1]!,
          grid[i + 1]![j]!,
          bulge((j + 0.5) / bends, row + (i + 0.5) / steps).map((n) => n * side) as unknown as V3,
        );
  }
  const up = row * FOLD;
  return skinned(k, cloth, { fine: 34, frame: [-3.72, -1.8, 3.72, 0.05] }, (c) => [
    c.fill(
      [
        [-4, 2],
        [4, 2],
        [4, -4],
        [-4, -4],
      ],
      CLOTH,
    ),
    ...[-1.85, 0, 1.85].map((x) =>
      c.line(
        [
          [x, up + 1],
          [x, up - 6],
        ],
        "rgba(60,66,68,0.55)",
        0.05,
      ),
    ),
    c.text("丸喰解体", [0, up - 1.55], 1.72, { fill: GREEN }),
    c.text("防塵シート", [-2.1, up - 3.3], 0.6, { fill: GREEN, weight: 800 }),
    c.fill(
      [
        [-4, up - 3.7],
        [-2, up - 3.3],
        [0.5, up - 3.8],
        [2.4, up - 3.1],
        [4, up - 3.5],
        [4, up - 6],
        [-4, up - 6],
      ],
      DUST,
    ),
  ]);
}

function cone(k: Kit, p: Paints): Piece {
  if (!k.fine)
    return k.turn(
      [
        [0.4, 0],
        [0, 1.3],
      ],
      p.orange,
      { sides: 8 },
    );
  return joined(
    k.block(0.86, 0.1, 0.86, p.rubber, 0, 0).at(0, 0.05, 0),
    k.turn(
      [
        [0.34, 0.1],
        [0.24, 0.5],
      ],
      p.orange,
      { sides: 9 },
    ),
    k.turn(
      [
        [0.24, 0.5],
        [0.16, 0.86],
      ],
      p.white,
      { sides: 9 },
    ),
    k.turn(
      [
        [0.16, 0.86],
        [0.06, 1.3],
        [0, 1.3],
      ],
      p.orange,
      { sides: 9 },
    ),
  );
}

export function beacon(k: Kit, p: Paints): Piece {
  return joined(
    k.turn(
      [
        [0.34, 0],
        [0.34, 0.2],
        [0, 0.2],
      ],
      p.frame,
      { sides: 12 },
    ),
    k.turn(
      [
        [0.27, 0.2],
        [0.27, 0.62],
        [0.16, 0.74],
        [0, 0.74],
      ],
      p.amber,
      { sides: 12 },
    ),
  );
}

export function deck(k: Kit, p: Paints): Piece {
  const plates = [0, 1].map((i) =>
    k
      .block(3.6, 0.16, 3.0, p.rust, 0.03, 0)
      .turn(80 + i * 5, i * 6 - 3, i * 7)
      .at(-5.9 - i * 0.6, 15.7 + i * 0.35, -8.75 - i * 0.26),
  );
  const fence = joined(
    ...SIDES.map((s) => k.rod([s * 1.25, 0, 0.35], [s * 1.1, 1.75, 0], 0.08, p.orange, 6)),
    ...SIDES.map((s) => k.rod([s * 1.25, 0, -0.35], [s * 1.1, 1.75, 0], 0.08, p.orange, 6)),
    striped(k, 3.0, 0.46, 0.08, p.yellow).at(0, 1.5, 0.06),
    striped(k, 3.0, 0.36, 0.08, p.yellow).at(0, 0.82, 0.16),
  );
  const cones = (
    [
      [-7.7, 18.86, -4.9, 3],
      [-6.2, 18.86, 7.0, -9],
      [-5.4, 18.86, -6.6, 6],
    ] as const
  ).map(([x, y, z, lean]) => cone(k, p).grow(1.15).turn(lean, 0, 0).at(x, y, z));
  const banner = joined(
    board(k, p, SAFETY).at(0, 0.75, 0),
    ...(k.fine
      ? SIDES.map((s) => k.rod([s * 2.5, -0.5, 0.1], [s * 2.5, 1.35, 0.1], 0.06, p.pipe, 5))
      : []),
  )
    .turn(3, 188, 0)
    .at(-0.4, 18.5, -4.5);
  const sorry = joined(
    board(k, p, SORRY).at(0, 1.75, 0),
    ...(k.fine
      ? SIDES.map((s) => k.rod([s * 0.9, 0, -0.1], [s * 0.9, 3.4, -0.1], 0.07, p.pipe, 6))
      : []),
    k.fine && k.rod([-0.9, 1.6, -0.1], [-0.9, 0, -1.5], 0.06, p.pipe, 5),
    k.fine && k.rod([0.9, 1.6, -0.1], [0.9, 0, -1.5], 0.06, p.pipe, 5),
  );
  return joined(
    ...plates,
    banner,
    fence.turn(0, -82, 0).at(-7.7, 18.86, 4.8),
    ...cones,
    sorry.grow(0.84).turn(-7, -78, 0).at(-7.8, 18.86, -6.9),
    board(k, p, KEEP_OUT).turn(0, -90, 2).at(-9.02, 12.6, 4.6),
  );
}

export function charge(k: Kit, p: Paints): Piece {
  const sticks = [0, 1, 2].map((i) => {
    const a = (i / 3) * Math.PI * 2;
    const [x, z] = [Math.cos(a) * 0.3, Math.sin(a) * 0.3];
    return k.rod([x, 1.3, z], [x, 2.9, z], 0.27, p.orange, 8);
  });
  return joined(
    k.turn(
      [
        [0, -0.9],
        [0.2, 0],
        [0.2, 3.5],
        [0, 3.5],
      ],
      p.worn,
      { sides: 8 },
    ),
    ...(k.fine ? sticks : [k.rod([0, 1.3, 0], [0, 2.9, 0], 0.55, p.orange, 8)]),
    k.fine && k.rod([0, 1.95, 0], [0, 2.25, 0], 0.6, p.frame, 9),
    k.rod([0, 3.5, 0], [0, 3.95, 0], 0.3, p.amber, 8),
  ).grow(1.15);
}

export function snag(k: Kit, p: Paints): Piece {
  if (!k.fine)
    return joined(
      k.block(2.4, 1.5, 1.4, p.concrete, 0, 0).turn(20, 30, -12),
      k.rod([1.6, 0.2, 0], [-3.8, 1.6, 0.2], 0.3, p.rust, 4),
    );
  const bars = Array.from({ length: 7 }, (_, i): Piece => {
    const [a, b, c] = [k.dice() - 0.5, k.dice() - 0.5, k.dice() - 0.5];
    return k.tube(
      [
        [1.6 + a, 0.2 + b * 0.6, c * 0.7],
        [0, a * 0.4, b * 0.4],
        [-2.1, 0.5 + b * 0.8, c * 0.9],
        [-3.7 - a * 1.2, 1.5 + b * 2.0, c * 2.2 + (i % 3) * 0.2],
      ],
      0.07,
      p.rust,
      { sides: 5, caps: false },
    );
  });
  const rough: V3[][] = [
    [
      [-1.35, 0.5, 0.35],
      [-1.4, 0.4, -0.5],
      [-1.2, -0.35, -0.45],
      [-1.25, -0.3, 0.4],
    ],
    [
      [-0.5, 0.95, 0.75],
      [-0.6, 0.85, -0.85],
      [-0.45, -0.8, -0.7],
      [-0.6, -0.75, 0.85],
    ],
    [
      [0.7, 0.8, 0.8],
      [0.85, 0.6, -0.75],
      [0.6, -0.9, -0.6],
      [0.75, -0.7, 0.7],
    ],
    [
      [1.25, 0.2, 0.3],
      [1.3, 0.25, -0.4],
      [1.1, -0.45, -0.3],
      [1.2, -0.4, 0.35],
    ],
  ];
  return joined(
    k.loft(rough, p.concrete, { smooth: 5 }).turn(20, 30, -12).at(0.2, -0.2, 0),
    ...bars,
    k.fine && drum(k, 0.34, 0.3, p.rust, 9).turn(0, 90, 0).at(-1.9, 0.45, 0),
  );
}

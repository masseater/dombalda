import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import type { Label } from "#/label/index.ts";
import type { Paints } from "./paints.ts";
import { drum, hbeam, SIDES, striped } from "./parts.ts";
import { CLOSED, GUIDE, SAFETY, SHEET, SORRY, WRECKING } from "./signs.ts";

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
  const beam = joined(
    upright(k, 3.5, 0.62, p.rust),
    upright(k, 2.7, 0.62, p.rust).turn(0, 0, 19).at(0, 3.42, 0),
  );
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
      [-1.5, -0.3],
      [1.7, -0.3],
      [1.5, 1.7],
      [0.65, 2.3],
      [0.5, 3.8],
      [-0.75, 5.7],
      [-0.8, 4.2],
      [-1.35, 3.6],
      [-1.15, 2.1],
    ],
    p.body,
  );
  return joined(
    beam.at(0.2, 0, 0),
    blade.at(0, 0, -0.42),
    bothSides(k, p, WRECKING, torn).turn(0, 0, -13).at(0.1, 2.75, 0.4),
    k.rod([1.4, -0.2, 0.1], [0.4, 2.9, 0.1], 0.13, p.pipe, 7),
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
    ...posts.map((x, i) => tube([x, low, 4.75], [x, high + tall[i]!, 4.75])),
    ...[16.4, 18.4, 20.4].map((y, i) => tube([x0 - 0.5, y, 4.86], [x1 + 0.3 + i * 0.25, y, 4.86])),
    ...(k.fine
      ? [
          tube([posts[0]!, 16.5, 4.68], [posts[2]!, 20.5, 4.68]),
          ...posts.map((x) => tube([x, 18.4, 3.3], [x, 18.4, 5.1])),
        ]
      : []),
    ...[0, 1, 2].map((i) =>
      k.block(2.3, 0.08, 0.5, p.wood, 0, 0).at(posts[i]! + 1.2, 18.52 + (i % 2) * 0.07, 4.35),
    ),
  );
}

export const FOLD = 1.5;

export function sheet(k: Kit, p: Paints, row: 0 | 1 | 2): Piece {
  const [wide, bends] = [7.2, k.fine ? 16 : 5];
  const wave = (i: number) => Math.sin(i * 1.7 + row * 0.6) * 0.09 + Math.sin(i * 0.63 + 1) * 0.07;
  const line = Array.from({ length: bends + 1 }, (_, i): P2 => [
    (i / bends - 0.5) * wide,
    wave((i * 16) / bends),
  ]);
  const thick = line.toReversed().map(([x, z]): P2 => [x, z - 0.05]);
  const cloth = k
    .prism([...line, ...thick], FOLD, p.cloth, { bevel: 0, wear: 0, smooth: 70 })
    .turn(90, 0, 0);
  const face = row === 1 ? k.stamp(cloth, SHEET) : cloth;
  return face.at(0, -FOLD / 2, 0);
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
      .block(5.4, 0.14, 1.9, p.rust, 0.03, 0)
      .turn(62 + i * 7, i * 5 - 2, 0)
      .at(-0.6 - i * 0.9, 15.55 + i * 0.2, -5.0 - i * 0.24),
  );
  const fence = joined(
    ...SIDES.map((s) => k.rod([s * 1.15, 0, 0.35], [s * 1.0, 1.55, 0], 0.07, p.orange, 6)),
    ...SIDES.map((s) => k.rod([s * 1.15, 0, -0.35], [s * 1.0, 1.55, 0], 0.07, p.orange, 6)),
    striped(k, 2.7, 0.4, 0.08, p.yellow).at(0, 1.32, 0.06),
    striped(k, 2.7, 0.3, 0.08, p.yellow).at(0, 0.72, 0.16),
  );
  const cones = (
    [
      [-7.9, 18.4, 3.0, 3],
      [-7.2, 18.4, 4.4, -9],
      [-5.6, 18.4, -4.6, 6],
    ] as const
  ).map(([x, y, z, lean]) => cone(k, p).turn(lean, 0, 0).at(x, y, z));
  const banner = board(k, p, SAFETY).turn(5, 180, 0).at(-0.4, 17.35, -4.3);
  return joined(
    ...plates,
    banner,
    fence.turn(0, 74, 0).at(-6.9, 18.4, -2.7),
    ...cones,
    board(k, p, SORRY).turn(-9, -96, 0).at(-8.3, 19.95, 1.05),
    ...(k.fine
      ? SIDES.map((s) =>
          k.rod([-8.0, 18.3, 1.05 + s * 0.9], [-8.1, 20.6, 1.05 + s * 0.9], 0.07, p.pipe, 6),
        )
      : []),
  );
}

export function snag(k: Kit, p: Paints): Piece {
  if (!k.fine)
    return joined(
      k.block(2.4, 1.5, 1.4, p.concrete, 0, 0).turn(20, 30, -12),
      k.rod([1.6, 0.2, 0], [-3.8, 1.6, 0.2], 0.3, p.rust, 4),
    );
  const bars = Array.from({ length: 9 }, (_, i): Piece => {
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

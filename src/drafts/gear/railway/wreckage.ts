import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import { doors, flank, SHELL } from "./coach.ts";
import { hose } from "./coupler.ts";
import { sideSign, sticker } from "./marks.ts";
import { railPaints } from "./paints.ts";
import { cooler } from "./roofing.ts";

const FLAT = { bevel: 0, wear: 0 };

export function ragged(k: Kit, long: number, deep: number): P2[] {
  const spots: P2[] = [[long / 2, deep * 0.2]];
  let x = long / 2;
  for (let high = true; x > -long / 2 + 0.3; high = !high) {
    x = Math.max(-long / 2, x - (high ? 0.16 + 0.5 * k.dice() : 0.2 + 0.75 * k.dice()));
    spots.push([x, deep * (high ? 0.4 + 0.6 * k.dice() ** 2 : 0.25 * k.dice())]);
  }
  return [...spots, [-long / 2, deep * 0.1]];
}

function edge(k: Kit, long: number, deep: number, paint = railPaints(k).torn): Piece {
  const outline: P2[] = [[-long / 2, -0.3], [long / 2, -0.3], ...ragged(k, long, deep)];
  return k.prism(outline, 0.07, paint, { ...FLAT, smooth: 5 });
}

function pole(k: Kit, x: number, z: number, high: number): Piece {
  return k.tube(
    [
      [x, 0, z],
      [x, high * 0.6, z],
      [x + 0.3, high * 0.9, z - 0.2],
      [x + 1.1, high, z - 0.5],
    ],
    0.055,
    railPaints(k).tread,
    { sides: 5 },
  );
}

function cushions(k: Kit, count: number): Piece {
  const p = railPaints(k);
  const wide = 0.62;
  const each = Array.from({ length: count }, (_, n) => {
    const x = (n - (count - 1) / 2) * wide;
    return joined(
      k.block(wide - 0.05, 0.3, 0.86, p.seat, 0, 0).at(x, 0.52, 0),
      k
        .block(wide - 0.05, 0.86, 0.2, p.seat, 0, 0)
        .turn(10, 0, 0)
        .at(x, 1.02, 0.46),
    );
  });
  return joined(...each, k.block(count * wide, 0.36, 0.7, p.vent, 0, 0).at(0, 0.18, 0.05));
}

function wall(k: Kit): Piece {
  const p = railPaints(k);
  const { half, floor, eave } = SHELL;
  const bays = [
    { wide: 2.1, glass: "none" },
    { wide: 2.1, glass: "dark" },
  ] as const;
  const deck: P2[] = [
    [-2.1, -half],
    [2.1, -half],
    ...ragged(k, 4.2, 1.1).map(([x, y]): P2 => [x, y + 0.1]),
  ];
  return joined(
    flank(k, bays, "banded", 2),
    k.fine &&
      k
        .panel(4.2, eave - floor, p.wall)
        .turn(0, 180, 0)
        .at(0, (eave + floor) / 2, half - 0.24),
    sideSign(k, "回送")?.at(0.6, 1.41, half + 0.07),
    edge(k, 4.2, 0.8).at(0, eave + 0.2, half - 0.06),
    k
      .prism(deck, 0.18, p.floor, { ...FLAT, smooth: 5 })
      .turn(-90, 0, 0)
      .at(0, floor, 0),
    k.fine && cushions(k, 4).at(0.7, floor, half - 0.7),
    k.fine && pole(k, -0.75, 1.5, 2.7).at(0, floor, 0),
  )
    .at(0, 0.2, -1.2)
    .turn(-9, 0, 10)
    .grow(1.2);
}

function doorway(k: Kit): Piece {
  const p = railPaints(k);
  const z = SHELL.half;
  const post = (x: number) =>
    joined(
      k.block(0.62, 2.9, 0.16, p.steel, 0, 0).at(x, 0.12, z - 0.08),
      k.block(0.63, 0.36, 0.17, p.first, 0, 0).at(x, -0.24, z - 0.06),
    );
  return joined(
    doors(k, { wide: 1.9, glass: "dark", ajar: 0.16 }),
    post(-1.4),
    post(1.4),
    k.block(3.4, 0.46, 0.2, p.first, 0, 0).at(0, 1.44, z - 0.08),
    k.fine && k.block(2.5, 0.3, 0.34, p.frame, 0, 0).at(0, 1.42, z - 0.3),
    k.fine && k.rod([-1.1, 1.3, z - 0.5], [0.9, 1.3, z - 0.5], 0.06, p.tread, 6),
    sticker(k, "door")?.at(-1.4, 0.7, z + 0.01),
    edge(k, 3.4, 0.7).at(0, 1.9, z - 0.08),
    edge(k, 3.4, 0.5)
      .turn(0, 0, 180)
      .at(0, -1.5, z - 0.08),
    k.fine &&
      hose(k, { from: [1.5, 1.5, z - 0.3], to: [2.1, 0.2, z - 0.5], sag: 0.3, radius: 0.07 }),
  )
    .at(0, -0.2, -z)
    .turn(-14, 0, 8)
    .grow(1.65);
}

function bench(k: Kit): Piece {
  const p = railPaints(k);
  const strap = (x: number) =>
    joined(
      k.block(0.06, 0.5, 0.04, p.wall, 0, 0).at(x, 2.55, -0.62),
      k
        .turn(
          [
            [0.2, -0.03],
            [0.24, 0],
            [0.2, 0.03],
            [0.16, 0],
            [0.2, -0.03],
          ],
          p.second,
          { sides: 9 },
        )
        .turn(90, 0, 0)
        .at(x, 2.12, -0.62),
    );
  const side = (x: number) => k.block(0.08, 1.5, 1.1, p.wall, 0, 0).at(x, 0.78, 0.05);
  return joined(
    cushions(k, 7),
    side(-2.26),
    side(2.26),
    k.block(4.6, 0.14, 1.9, p.floor, 0, 0).at(0, -0.06, -0.1),
    k.block(4.6, 1.5, 0.08, p.wall, 0, 0).at(0, 1.4, 0.72),
    edge(k, 4.6, 0.5).at(0, 2.4, 0.72),
    k.fine && pole(k, -2.24, -0.52, 2.8),
    k.fine && k.rod([-1.15, 2.8, -0.62], [2.4, 2.78, -0.62], 0.05, p.tread, 5),
    ...[-0.6, 0.2, 1.0, 1.8].map((x) => k.fine && strap(x)),
  )
    .at(0, -1.1, 0)
    .turn(12, 0, -7)
    .grow(1.25);
}

const FRAME: readonly P2[] = [
  [-1.7, 0.72],
  [-0.7, 0.72],
  [-0.4, 0.46],
  [0.4, 0.46],
  [0.7, 0.72],
  [1.7, 0.72],
  [1.6, 1.08],
  [0.5, 0.92],
  [-0.5, 0.92],
  [-1.6, 1.08],
];

function truck(k: Kit): Piece {
  const p = railPaints(k);
  const rim: readonly P2[] = [
    [0, -0.05],
    [0.64, -0.1],
    [0.64, -0.03],
    [0.55, 0.02],
    [0.55, 0.12],
    [0, 0.06],
  ];
  const near = joined(
    ...[-0.98, 0.98].map((x) =>
      k.turn(rim, p.tread, { sides: 12 }).turn(90, 0, 0).at(x, 0.55, 0.94),
    ),
    k.prism(FRAME, 0.28, p.frame, { ...FLAT, smooth: 20 }).at(0, 0, 1.42),
    ...[-0.98, 0.98].map((x) => k.block(0.46, 0.44, 0.36, p.iron, 0, 0).at(x, 0.55, 1.46)),
    k.fine && k.rod([-0.8, 1.16, 1.62], [0.8, 1.16, 1.62], 0.08, p.mark, 6),
    k
      .turn(
        [
          [0.36, 0],
          [0.48, 0.12],
          [0.42, 0.34],
          [0, 0.36],
        ],
        p.rubber,
        { sides: 9 },
      )
      .at(0, 0.9, 1.3),
  );
  return joined(
    near,
    near.copy().flip("z"),
    k.block(0.7, 0.4, 2.5, p.frame, 0, 0).at(0, 0.76, 0),
    ...[-0.98, 0.98].map((x) => k.rod([x, 0.55, -1.3], [x, 0.55, 1.3], 0.11, p.iron, 7)),
    k.fine && k.rod([-0.46, 0.5, -0.3], [-0.46, 0.5, 0.42], 0.3, p.grime, 9),
    k.fine &&
      hose(k, {
        from: [0.5, 0.9, 0.5],
        to: [1.5, 0.1, 0.2],
        sag: -0.4,
        radius: 0.08,
        paint: "mark",
      }),
  )
    .at(0, -0.6, 0)
    .turn(24, 0, 6)
    .grow(1.5);
}

function mast(k: Kit): Piece {
  const p = railPaints(k);
  const shed: readonly P2[] = [
    [0.12, 0],
    [0.2, 0.16],
    [0.1, 0.36],
    [0, 0.36],
  ];
  const corners = [-0.9, 0.9].flatMap((x) => [-0.66, 0.66].map((z): V3 => [x, 0, z]));
  const knee: V3 = [1.6, 1.5, 0.1];
  const tip: V3 = [-1.5, 2.3, 0.5];
  const skid = (x: number) =>
    k.tube(
      [
        [x, -0.34, -1.75],
        [x, 0.02, -1.35],
        [x, 0.06, 0],
        [x, 0.02, 1.35],
        [x, -0.3, 1.7],
      ],
      0.07,
      p.copper,
      { sides: 5 },
    );
  return joined(
    ...corners.map((at) => k.turn(shed, p.insulator, { sides: 7, smooth: 8 }).at(...at)),
    ...[-0.66, 0.66].map((z) => k.rod([-1.1, 0.42, z], [1.1, 0.42, z], 0.08, p.first, 6)),
    ...[-0.9, 0.2, 0.9].map((x) => k.rod([x, 0.42, -0.8], [x, 0.42, 0.8], 0.08, p.first, 6)),
    k.tube([[0.2, 0.5, 0], knee], (s) => 0.2 - s * 0.05, p.first, { sides: 8 }),
    ...[-0.16, 0.16].map((z) =>
      k.tube([knee, [0.1, 2.2, 0.3 + z * 2], [tip[0], tip[1], tip[2] + z * 3]], 0.085, p.frame, {
        sides: 6,
      }),
    ),
    joined(skid(-0.3), skid(0.3))
      .turn(0, 14, 20)
      .at(...tip),
    k
      .prism(
        [[-1.9, -1.3], [1.9, -1.3], ...ragged(k, 3.8, 0.9).map(([x, y]): P2 => [x, y + 0.8])],
        0.1,
        p.roof,
        { ...FLAT, smooth: 5 },
      )
      .turn(-90, 0, 0)
      .at(0, -0.04, 0),
  )
    .at(0, -1, -0.1)
    .turn(-10, 0, 14)
    .grow(1.5);
}

function chiller(k: Kit): Piece {
  const p = railPaints(k);
  const roof: P2[] = [
    [-2.5, -1.9],
    [2.5, -1.9],
    ...ragged(k, 5, 0.9).map(([x, y]): P2 => [x, y + 1.7]),
  ];
  return joined(
    cooler(k, { long: 4.3, wide: 3.3, high: 1.25, fans: 2 }).at(0, 0.05, 0),
    k.prism(roof, 0.12, p.first, { ...FLAT, smooth: 5 }).turn(-90, 0, 0),
    k.fine && k.block(2.6, 0.7, 1.5, p.vent, 0, 0).at(0.3, -0.4, 0),
    k.fine && hose(k, { from: [2, 0.4, 1.2], to: [3, -0.7, 1.7], sag: 0.4, radius: 0.1 }),
    k.fine &&
      hose(k, {
        from: [2, 0.4, -0.9],
        to: [2.9, -0.9, -1.2],
        sag: 0.3,
        radius: 0.09,
        paint: "copper",
      }),
  )
    .at(0, -0.4, 0)
    .turn(16, 0, -9)
    .grow(1.15);
}

export const WRECKS = [doorway, bench, truck, wall, mast, chiller];

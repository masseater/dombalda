import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import { told } from "./livery.ts";
import { disc, flood, hoses, huesOf, sheaves, stock, strut } from "./steel.ts";

export const JAW_PIN: V3 = [0.9, -1.55, 0];

type Loop = readonly P2[];
const looped = (x: number, half: Loop): V3[] =>
  [...half, ...half.toReversed().map(([y, z]): P2 => [y, -z])].map(([y, z]): V3 => [x, y, z]);

const CRANIUM = [
  [-1.9, 0.3, 2.2, 1.2, 0.36],
  [-1.2, -0.8, 3.8, 1.9, 0.4],
  [0.2, -1.2, 4.45, 2.2, 0.44],
  [1.9, -1, 3.95, 2.25, 0.62],
  [3.15, -0.3, 2.7, 2.1, 1.15],
] as const;

const MUZZLE = [
  [1.6, -1.45, 1.25, 2.02],
  [3.5, -1.66, 1.05, 1.92],
  [4.8, -1.74, 0.5, 1.62],
  [5.6, -1.68, -0.4, 1.12],
] as const;

function cranium(k: Kit): Piece {
  const { pitch } = huesOf(k);
  const rings = CRANIUM.map(([x, low, top, wide, ridge]) => {
    const at = (share: number) => low + (top - low) * share;
    return looped(x, [
      [low, wide * 0.62],
      [at(0.2), wide],
      [at(0.5), wide * 0.94],
      [at(0.78), wide * 0.58],
      [top, ridge],
    ]);
  });
  return k.hull(rings, pitch, { bevel: 0.09, wear: 0.16, smooth: 30 });
}

function crest(k: Kit): Piece {
  const { steel, bare, pitch } = huesOf(k);
  const blade: P2[] = [
    [-2.05, 1.7],
    [-1.62, 3.5],
    [-0.7, 4.72],
    [0.35, 5],
    [1.8, 4.42],
    [3.1, 3.05],
    [2.9, 2.6],
    [1.7, 3.6],
    [0.2, 4.1],
    [-1.05, 3.5],
    [-1.7, 1.7],
  ];
  return joined(
    ...[-1, 1].map((s) =>
      k.prism(blade, 0.16, pitch, { bevel: 0.04, wear: 0.12 }).at(0, 0, s * 0.42),
    ),
    ...(
      [
        [-0.75, 4.28, 0.62],
        [0.45, 4.52, 0.62],
        [1.65, 4, 0.56],
      ] as const
    ).map(([x, y, radius]) => sheaves(k, 1, radius, 0.4, steel).at(x, y, 0)),
    ...[-0.75, 0.45, 1.65].map((x, i) => disc(k, 0.16, 1.1, bare, 8).at(x, [4.28, 4.52, 4][i]!, 0)),
  );
}

function brow(k: Kit): Piece {
  const { pitch, steel, work } = huesOf(k);
  const line: V3[] = [
    [2.5, 1.55, -2.55],
    [3, 2.3, -2.3],
    [3.6, 2.3, -1.5],
    [3.9, 2, -0.6],
    [3.92, 1.9, 0],
    [3.9, 2, 0.6],
    [3.6, 2.3, 1.5],
    [3, 2.3, 2.3],
    [2.5, 1.55, 2.55],
  ];
  const lights = [-1.65, -0.58, 0.58, 1.65].map((z) =>
    flood(k, 0.38, steel, work)
      .turn(0, z * -5, -10)
      .at(3.42 - Math.abs(z) * 0.12, 3.22, z),
  );
  return joined(
    k.tube(line, (s) => 0.5 + 0.18 * Math.sin(Math.PI * s), pitch, { sides: 10 }),
    k.rod([3.2, 3.1, -2], [3.2, 3.1, 2], 0.12, steel, 6),
    ...lights,
  );
}

function eyes(k: Kit): Piece {
  const { ink, steel, lamp } = huesOf(k);
  const eye = (s: number) =>
    joined(
      k.block(1, 1.2, 2.3, ink, 0.08, 0).at(3, 1.4, s * 1.3),
      flood(k, 0.54, steel, lamp)
        .turn(0, s * -8, -6)
        .at(3.62, 1.32, s * 0.98),
      flood(k, 0.42, steel, lamp)
        .turn(0, s * -34, -4)
        .at(3.3, 1.42, s * 1.92),
      flood(k, 0.46, steel, lamp)
        .turn(0, s * -82, -4)
        .at(2.35, 1.36, s * 2.42),
    );
  return joined(eye(1), eye(-1));
}

export function tooth(k: Kit, high: number, wide: number, paint: number): Piece {
  const side: P2[] = [
    [-wide * 0.62, 0],
    [wide * 0.62, 0],
    [wide * 0.42, -high * 0.55],
    [wide * 0.12, -high],
    [-wide * 0.1, -high],
  ];
  return k.prism(side, wide, paint, { bevel: 0.05, wear: 0 });
}

const lipOf = (front: number, back: number, half: number, y: number): V3[] => [
  [back, y, -half],
  [front - 1.3, y, -half],
  [front - 0.45, y, -half * 0.72],
  [front, y, -half * 0.3],
  [front, y, half * 0.3],
  [front - 0.45, y, half * 0.72],
  [front - 1.3, y, half],
  [back, y, half],
];

function muzzle(k: Kit): Piece {
  const { pitch, bare, steel, ink, ivory, warm } = huesOf(k);
  const rings = MUZZLE.map(([x, low, top, half]) =>
    looped(x, [
      [low, half * 0.9],
      [low + (top - low) * 0.3, half],
      [low + (top - low) * 0.72, half * 0.9],
      [top, half * 0.5],
    ]),
  );
  const nostril = (s: number) =>
    joined(disc(k, 0.44, 0.34, steel, 12), disc(k, 0.31, 0.4, ink, 10))
      .turn(0, 90, 0)
      .turn(0, 0, 44)
      .turn(0, s * -16, 0)
      .at(5.1, 0.22, s * 0.56);
  const fangs = [-1, 1].map((s) => tooth(k, 1.42, 0.56, ivory).at(4.92, -1.66, s * 1.12));
  const front = [-0.68, -0.23, 0.23, 0.68].map((z) =>
    tooth(k, 0.6, 0.36, ivory).at(5.38 - z * z * 0.5, -1.68, z),
  );
  const molars = [-1, 1].flatMap((s) =>
    [2.5, 3.2, 3.9].map((x) => tooth(k, 0.56, 0.42, ivory).at(x, -1.64, s * 1.66)),
  );
  return joined(
    k.hull(rings, pitch, { bevel: 0.08, wear: 0.18, smooth: 34 }),
    nostril(1),
    nostril(-1),
    k.tube(lipOf(5.5, 1.8, 1.86, -1.6), 0.15, bare, { sides: 7 }),
    k.fine && stock(k, 3.6, 0.16, 3.1, ink, 0).at(3.3, -1.7, 0),
    stock(k, 0.1, 1.1, 2.4, warm, 0).at(1.7, -2.3, 0),
    ...fangs,
    ...(k.fine ? [...front, ...molars] : []),
  );
}

function temple(k: Kit, s: number): Piece {
  const { pitch, steel, bare, ink, rope } = huesOf(k);
  const cheek: P2[] = [
    [-1, 1.2],
    [1.4, 1.5],
    [2.5, 0.6],
    [2.9, -0.7],
    [2, -2.4],
    [0.3, -2.7],
    [-0.8, -1.2],
  ];
  const ear: P2[] = [
    [0.16, 0],
    [0.24, 0.42],
    [0.66, 0.95],
    [0.58, 0.95],
    [0.12, 0.42],
  ];
  return joined(
    k.prism(cheek, 0.5, pitch, { bevel: 0.09, wear: 0.16 }).at(0, 0, s * 1.98),
    disc(k, 1.06, 0.6, steel, 18).at(JAW_PIN[0], JAW_PIN[1], s * 2.2),
    disc(k, 0.5, 0.86, bare, 12).at(JAW_PIN[0], JAW_PIN[1], s * 2.2),
    k
      .turn(ear, steel, { sides: 12 })
      .turn(s * 74, 0, -22)
      .at(-0.5, 1.75, s * 1.95),
    k.rod([-0.7, 0.7, s * 2.3], [1.1, -0.8, s * 2.42], 0.26, ink, 8),
    k.rod([1.1, -0.8, s * 2.42], [2.2, -1.75, s * 2.34], 0.15, bare, 8),
    hoses(
      k,
      [0, 1].map((i) => [
        [-1.7, 0.4 - i * 0.5, s * 1.4],
        [-0.6, -0.2 - i * 0.6, s * 2.3],
        [1.2, 0.2 - i * 0.4, s * 2.45],
        [2.5, 0.2 - i * 0.5, s * 2.05],
      ]),
      0.11,
      rope,
    ),
  );
}

export function skull(k: Kit): Piece {
  const { pitch, steel, lamp } = huesOf(k);
  const number = told(1.9, 1.5, [
    { text: "01", at: [0.95, 0.78], size: 1.5, fill: "#ece8dc", letters: "latin", weight: 900 },
  ]);
  return joined(
    cranium(k),
    crest(k),
    brow(k),
    eyes(k),
    muzzle(k),
    temple(k, 1),
    temple(k, -1),
    k.block(0.4, 2, 2.4, pitch, 0.08, 0.12).at(-1.95, 1.2, 0),
    k.plate(number).dye(pitch).turn(0, -90, 0).at(-2.17, 1.2, 0),
    ...[-1, 1].map((s) =>
      flood(k, 0.5, steel, lamp)
        .turn(0, 180 + s * 14, 0)
        .at(-1.62, 2.85, s * 1.2),
    ),
  );
}

export function jaw(k: Kit): Piece {
  const { pitch, steel, bare, ivory, ink } = huesOf(k);
  const ring = (y: number, back: number, front: number, half: number): V3[] =>
    lipOf(front, back, half, y);
  const front = 4.5;
  const arm: P2[] = [
    [-0.7, 0.4],
    [0.3, 0.7],
    [1.3, 0.1],
    [3, -0.35],
    [3, -1.05],
    [1.3, -1.2],
    [-0.4, -0.65],
  ];
  const fangs = [-1, 1].map((s) =>
    tooth(k, 1.15, 0.5, ivory)
      .turn(180, 0, 0)
      .at(front - 0.62, -0.42, s * 1.3),
  );
  const small = [-0.75, -0.25, 0.25, 0.75].map((z) =>
    tooth(k, 0.62, 0.38, ivory)
      .turn(180, 0, 0)
      .at(front - 0.26 - z * z * 0.5, -0.4, z),
  );
  const molars = [-1, 1].flatMap((s) =>
    [1.4, 2.1, 2.8].map((x) =>
      tooth(k, 0.54, 0.42, ivory)
        .turn(180, 0, 0)
        .at(x, -0.4, s * 1.62),
    ),
  );
  return joined(
    k.loft(
      [
        ring(-0.36, 0.5, front, 1.86),
        ring(-1.25, 0.7, front - 0.2, 1.72),
        ring(-2, 1.2, front - 1.1, 1.2),
      ],
      pitch,
      {
        smooth: 34,
      },
    ),
    k.fine && stock(k, 3.4, 0.1, 3.1, ink, 0).at(2.2, -0.36, 0),
    k.tube(lipOf(front + 0.06, 0.6, 1.92, -0.4), 0.17, bare, { sides: 7 }),
    ...[-1, 1].map((s) => k.prism(arm, 0.34, steel, { bevel: 0.06, wear: 0.14 }).at(0, 0, s * 2)),
    ...fangs,
    ...(k.fine ? [...small, ...molars] : []),
  );
}

export function throat(k: Kit): Piece {
  const { rubber, steel, ink, rope } = huesOf(k);
  const rings = [
    [-0.7, 1.75],
    [0.1, 1.62],
    [0.9, 1.55],
    [1.7, 1.5],
  ] as const;
  return joined(
    ...rings.map(([x, radius], i) =>
      disc(k, radius, 0.46, i % 2 ? steel : rubber, 20)
        .turn(0, 90, 0)
        .at(x, 0, 0),
    ),
    k.rod([-1.4, 0, 0], [2.6, 0, 0], 1.25, ink, 12),
    hoses(
      k,
      [-1, -0.35, 0.35, 1].map((z, i) => [
        [-1.6, -1.2, z],
        [-0.3, -2.3 - (i % 2) * 0.5, z],
        [1.1, -2.2 - (i % 3) * 0.3, z * 0.9],
        [2.4, -1.1, z * 0.8],
      ]),
      0.17,
      rope,
    ),
  ).turn(0, 0, 25);
}

export function mast(k: Kit): Piece {
  const { steel, ink, lamp, bare, chalk } = huesOf(k);
  const legs = (from: number, to: number, paint: number) =>
    k.fine
      ? k.lattice([0, from, 0], [0, to, 0], 0.9, 0.9, paint, { bays: 2, chord: 0.14, brace: 0.08 })
      : stock(k, 0.5, to - from, 0.5, paint).at(0, (from + to) / 2, 0);
  const cap: P2[] = [
    [0.34, 0],
    [0.34, 0.5],
    [0, 0.74],
  ];
  return joined(
    legs(0, 2.2, steel),
    legs(2.2, 4.4, chalk),
    k.fine && legs(4.4, 5.8, steel),
    stock(k, 1.6, 0.08, 1.6, ink).at(0, 4.4, 0),
    strut(k, [-1.3, 6, 0], [1.3, 6, 0], 0.24, 0.3, steel),
    k.rod([0, 5.8, 0], [0, 6, 0], 0.16, ink, 8),
    k.turn(cap, lamp, { sides: 8 }).at(0.5, 4.45, 0.5),
    k.fine &&
      joined(
        k.rod([0.3, 4.4, -0.5], [0.4, 8.4, -0.6], 0.045, ink, 4),
        k.rod([-0.4, 4.4, 0.4], [-0.7, 7.4, 0.5], 0.045, ink, 4),
        disc(k, 0.5, 0.16, bare, 12).turn(0, 60, 0).at(-0.5, 3, -0.6),
      ),
  );
}

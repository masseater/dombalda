import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import type { Mark } from "#/label/index.ts";
import { hazard, told } from "./livery.ts";
import {
  disc,
  flood,
  hoses,
  huesOf,
  ladder,
  louver,
  railing,
  sheaves,
  stock,
  strut,
} from "./steel.ts";

const DOME: readonly (readonly [
  x: number,
  foot: number,
  top: number,
  wide: number,
  ridge: number,
])[] = [
  [-3.3, 0.5, 2.5, 1.7, 0.8],
  [-2.4, 0, 4.2, 2.5, 1],
  [-0.4, 0, 5.6, 2.8, 1.05],
  [1.9, 1, 5.6, 2.85, 1.1],
  [3.7, 1.9, 4.5, 2.75, 1.35],
];

function dome(k: Kit): Piece {
  const { gold } = huesOf(k);
  const rings = DOME.map(([x, foot, top, wide, ridge]): V3[] => {
    const at = (share: number) => foot + (top - foot) * share;
    const half: readonly P2[] = [
      [foot, wide * 0.84],
      [at(0.3), wide],
      [at(0.66), wide * 0.9],
      [top - 0.12, ridge],
    ];
    const other = half.toReversed().map(([y, z]): P2 => [y, -z]);
    return [...half, ...other].map(([y, z]): V3 => [x, y, z]);
  });
  return k.hull(rings, gold, { bevel: 0.1, wear: 0.24 });
}

function crown(k: Kit): Piece {
  const { bone, ink, steel, gold, lamp } = huesOf(k);
  const side: P2[] = [
    [-2, -0.6],
    [-2.5, 1],
    [-1.8, 1.9],
    [3.7, 2.5],
    [4.3, 2.3],
    [4.2, 0.9],
    [2.4, 0.1],
    [1.4, -1.2],
  ];
  const number = told(1.8, 1.8, [
    { text: "01", at: [0.9, 0.94], size: 1.7, fill: "#1b1c1e", letters: "latin", weight: 900 },
  ]);
  const cheekSide = (s: number) =>
    joined(
      k.prism(side, 0.3, bone, { bevel: 0.07, wear: 0.2 }).at(0, 0, s * 2.75),
      k.block(0.9, 1.3, 0.5, gold, 0.08, 0.14).at(-1.9, 2.5, s * 2.75),
      flood(k, 0.6, ink, lamp)
        .turn(0, 180, 0)
        .at(-2.45, 2.55, s * 2.8),
      railing(
        k,
        [
          [3.4, 4, s * 2.35],
          [1.8, 4.6, s * 2.45],
          [-0.6, 4.6, s * 2.4],
        ],
        bone,
        0.95,
      ),
    );
  return joined(
    dome(k),
    cheekSide(1),
    cheekSide(-1),
    k.block(5.9, 2.4, 4.9, ink, 0.12, 0).at(1.1, 0.8, 0),
    k.fine && k.plate(number).dye(gold).turn(0, -90, 0).turn(0, 0, -55).at(-1.45, 5, 0),
    louver(k, 2.3, 1.2, ink).turn(0, -90, 0).turn(0, 0, -28).at(-2.98, 3.2, 0),
    ...[0, 1, 2].map((i) => sheaves(k, 2, 0.7, 0.34, steel).at(0.5 + i * 1.15, 5.62 - i * 0.06, 0)),
    ...[-1, 1].map((s) =>
      k
        .prism(
          [
            [-0.3, 5.3],
            [0.1, 6],
            [3.1, 5.9],
            [3.5, 4.6],
          ],
          0.12,
          ink,
          { bevel: 0, wear: 0 },
        )
        .at(0, 0, s * 0.5),
    ),
  );
}

function brow(k: Kit): Piece {
  const { gold, ink, steel } = huesOf(k);
  const half = (s: number) =>
    joined(
      k.block(2, 1.42, 3.7, gold, 0.12, 0.2),
      k.fine &&
        k
          .plate(hazard(3.4, 0.6, s))
          .turn(0, 90, 0)
          .at(1.03, -0.3, 0),
      k.fine &&
        k
          .plate(
            told(1.5, 0.46, [
              {
                text: s > 0 ? "頭上注意" : "SWL 65 t",
                at: [0.75, 0.24],
                size: 0.36,
                fill: "#17181a",
                weight: 900,
              },
            ]),
          )
          .turn(0, 90, 0)
          .at(1.03, 0.34, 0),
      stock(k, 1.5, 1.2, 0.2, ink).at(0, 0, s * 1.9),
    )
      .turn(s * 13, s * 11, 0)
      .at(4.5, 2.95, s * 1.85);
  return joined(half(1), half(-1), k.block(1.6, 1.6, 0.9, steel, 0.1, 0.14).at(5, 2.55, 0));
}

function eyes(k: Kit): Piece {
  const { ink, steel, lamp } = huesOf(k);
  const rows = [
    [0.98, 1.36, 0.5],
    [1.88, 1.66, 0.44],
    [2.62, 1.94, 0.34],
  ] as const;
  const socket = (s: number) =>
    joined(
      k
        .block(1.1, 1.3, 2.7, ink, 0.1, 0)
        .turn(s * 14, 0, 0)
        .at(4.2, 1.62, s * 1.75),
      ...rows.map(([z, y, radius]) =>
        flood(k, radius, steel, lamp)
          .turn(0, s * -7, -7)
          .at(4.86, y - 0.12, s * z),
      ),
      flood(k, 0.56, steel, lamp)
        .turn(0, s * -68, -5)
        .at(4.3, 1.62, s * 3.16),
    );
  return joined(socket(1), socket(-1));
}

function cabin(k: Kit): Piece {
  const { bone, glass, ink, warm, bare, steel } = huesOf(k);
  const side: P2[] = [
    [2.6, 0.9],
    [6.5, 0.75],
    [7.35, -0.35],
    [6.75, -2.05],
    [2.6, -2.2],
  ];
  const wide = 3.1;
  const [roof, nose, chin] = [side[1]!, side[2]!, side[3]!];
  const post = (a: P2, b: P2, z: number, thick = 0.2) =>
    strut(k, [a[0], a[1], z], [b[0], b[1], z], thick, thick, bone);
  const across = (a: P2, thick = 0.22) =>
    stock(k, thick, thick, wide + 0.1, bone).at(a[0], a[1], 0);
  const scene: readonly Mark[] = [
    { rect: [0, 0, 2.7, 1.7], fill: "#1d2a30" },
    { path: "M0 0H2.7V.55H0z", fill: "#35474c" },
    { path: "M.95 1.7V.72Q.95 .5 1.15 .5H1.55Q1.75 .5 1.75 .72V1.7z", fill: "#0a0d0f" },
    { path: "M1.12 .5V.24Q1.12 .14 1.24 .14H1.46Q1.58 .14 1.58 .24V.5z", fill: "#0a0d0f" },
    { rect: [0.45, 1.12, 0.42, 0.5], fill: "#3d3a30" },
    { rect: [1.83, 1.12, 0.42, 0.5], fill: "#3d3a30" },
    { rect: [0.5, 1.16, 0.12, 0.08], fill: "#e8b04a" },
    { rect: [1.92, 1.16, 0.2, 0.08], fill: "#58c06a" },
  ];
  const slope = (a: P2, b: P2): [number, number] => [
    Math.hypot(b[0] - a[0], b[1] - a[1]),
    (Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180) / Math.PI,
  ];
  const [tall, lean] = slope(nose, chin);
  const pane = k
    .plate(told(2.7, 1.7, scene, 90), wide - 0.3, tall - 0.24)
    .dye(glass)
    .turn(0, 90, 0)
    .turn(0, 0, lean)
    .at((nose[0] + chin[0]) / 2 + 0.06, (nose[1] + chin[1]) / 2, 0);
  return joined(
    k.prism(side, wide - 0.12, glass, { bevel: 0.03, wear: 0 }),
    k.fine && pane,
    ...[-1, 1].flatMap((s) => {
      const z = (s * wide) / 2;
      return [
        post(side[0]!, roof, z, 0.26),
        post(roof, nose, z),
        post(nose, chin, z),
        post(chin, side[4]!, z, 0.26),
        post([4.6, 0.85], [4.6, -2.1], z, 0.18),
        stock(k, 1.9, 2.8, 0.1, bone).at(3.6, -0.65, z),
      ];
    }),
    across(roof, 0.26),
    across(nose),
    across(chin, 0.3),
    k.block(4, 0.24, wide + 0.3, bone, 0.06, 0.1).at(4.5, 0.92, 0),
    post(nose, chin, 0, 0.14),
    k.fine && strut(k, [7.3, -1.2, 0.2], [6.98, -1.9, 1], 0.05, 0.05, ink),
    stock(k, 0.08, 0.16, 1.5, warm, 0).at(6.62, 0.5, 0),
    ...[-1, 1].map((s) =>
      joined(
        disc(k, 0.44, 0.34, ink, 14).turn(0, 90, 0),
        k.fine && disc(k, 0.3, 0.4, steel, 10).turn(0, 90, 0),
      ).at(7.05, -1.75, s * 0.62),
    ),
    k.fine && k.block(1.3, 0.5, 1.6, bare, 0.05, 0).at(4.2, 1.25, 0),
  );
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

function lip(k: Kit): Piece {
  const { rubber, steel, ivory, gold } = huesOf(k);
  const arc = (z: number): number => 7.1 - (z / 2.9) ** 2 * 1.15;
  const line = Array.from({ length: 9 }, (_, i): V3 => {
    const z = -2.75 + (i * 5.5) / 8;
    return [arc(z), -2.5, z];
  });
  const teeth = [-2.2, -1.62, -1, -0.34, 0.34, 1, 1.62, 2.2].map((z) => {
    const fang = Math.abs(Math.abs(z) - 1.62) < 0.05;
    return tooth(k, fang ? 1.6 : 0.86, fang ? 0.58 : 0.48, ivory).at(arc(z) - 0.4, -2.75, z);
  });
  return joined(
    k.block(3.6, 0.7, 5.2, gold, 0.08, 0.16).at(4.7, -2.5, 0),
    k.tube(line, 0.46, rubber, { sides: 10 }),
    ...[-1, 1].map((s) => k.rod([5.95, -2.5, s * 2.72], [2.6, -2.3, s * 2.85], 0.4, rubber, 10)),
    ...(k.fine ? teeth : teeth.filter((_, i) => i % 5 === 1)),
    k.fine && stock(k, 0.5, 0.3, 4.6, steel).at(6.2, -2.9, 0),
  );
}

export function skull(k: Kit): Piece {
  const { bone, steel, ink, rope, gold, bare } = huesOf(k);
  const cheek = (s: number) =>
    joined(
      k
        .prism(
          [
            [0, 1.4],
            [4, 1.7],
            [4.6, 0.4],
            [3.7, -2.2],
            [1.6, -3],
            [0, -2.6],
            [-0.8, -0.6],
          ],
          0.9,
          bone,
          { bevel: 0.1, wear: 0.2 },
        )
        .at(0, 0, s * 2.2),
      disc(k, 1.15, 0.6, steel, 18).at(1.2, -2.2, s * 2.85),
      disc(k, 0.6, 0.9, gold, 12).at(1.2, -2.2, s * 2.85),
      k.fine &&
        ladder(k, 3, gold)
          ?.turn(0, 90, 0)
          .at(2.9, -1.7, s * 2.78),
      k
        .turn(
          [
            [0.2, 0],
            [0.24, 0.5],
            [0.72, 1.15],
            [0.66, 1.15],
            [0.12, 0.5],
          ],
          bare,
          { sides: 12 },
        )
        .turn(s * 72, 0, -24)
        .at(0.4, 1.7, s * 2.7),
      hoses(
        k,
        [0, 1].map((i) => [
          [-1.4, 0.8 - i * 0.6, s * 2.4],
          [0.2, 0.2 - i * 0.7, s * 3.05],
          [2.2, -0.4 - i * 0.4, s * 3],
          [3.7, -0.5 - i * 0.5, s * 2.75],
        ]),
        0.12,
        rope,
      ),
    );
  return joined(
    crown(k),
    brow(k),
    eyes(k),
    cheek(1),
    cheek(-1),
    cabin(k),
    lip(k),
    k.block(4, 3, 3.9, ink, 0.1, 0).at(1.6, -1, 0),
  );
}

export function jaw(k: Kit): Piece {
  const { steel, ivory, gold, rubber, ink } = huesOf(k);
  const arc = (z: number): number => 6.1 - (z / 2.8) ** 2 * 1.2;
  const ring = (y: number, back: number, front: number, half: number): V3[] => [
    [back, y, -half],
    [front - 1.5, y, -half],
    [front - 0.4, y, -half * 0.7],
    [front, y, 0],
    [front - 0.4, y, half * 0.7],
    [front - 1.5, y, half],
    [back, y, half],
  ];
  const line = Array.from({ length: 9 }, (_, i): V3 => {
    const z = -2.6 + (i * 5.2) / 8;
    return [arc(z) + 0.1, -0.5, z];
  });
  const teeth = [-1.95, -1.3, -0.66, 0, 0.66, 1.3, 1.95].map((z) =>
    tooth(k, Math.abs(z) > 1.8 ? 1.35 : 0.84, 0.48, ivory)
      .turn(180, 0, 0)
      .at(arc(z) - 0.55, -0.4, z),
  );
  const arm: P2[] = [
    [-0.9, 0.5],
    [0.3, 0.95],
    [1.5, 0.3],
    [4.4, -0.35],
    [4.4, -1.2],
    [1.6, -1.5],
    [-0.5, -0.8],
  ];
  return joined(
    k.loft(
      [ring(-0.5, 0.6, 5.9, 2.7), ring(-1.5, 0.8, 5.6, 2.45), ring(-2.35, 1.4, 4.5, 1.8)],
      steel,
      {
        smooth: 34,
      },
    ),
    k.fine && stock(k, 4.2, 0.1, 4.4, ink, 0).at(2.8, -0.44, 0),
    ...[-1, 1].flatMap((s) => [
      k.prism(arm, 0.46, gold, { bevel: 0.08, wear: 0.16 }).at(0, 0, s * 2.62),
      disc(k, 0.72, 0.62, ink, 14).at(0, 0, s * 2.62),
      k.rod([5, -0.5, s * 2.42], [2.4, -0.42, s * 2.68], 0.34, rubber, 10),
    ]),
    k.tube(line, 0.42, rubber, { sides: 10 }),
    ...(k.fine ? teeth : teeth.filter((_, i) => i % 3 === 0)),
    k.fine &&
      k
        .plate(
          told(2.6, 0.7, [
            { text: "グラブ 12 m3", at: [1.3, 0.36], size: 0.4, fill: "#e8e2d2", weight: 900 },
          ]),
        )
        .dye(steel)
        .turn(0, 90, 0)
        .turn(0, 0, -22)
        .at(5.86, -1.35, 0),
  );
}

export function throat(k: Kit): Piece {
  const { rubber, steel, ink, rope, bare } = huesOf(k);
  const rings = [
    [-1.6, 2.75],
    [-0.9, 2.95],
    [-0.2, 2.85],
    [0.5, 2.7],
    [1.2, 2.55],
  ] as const;
  return joined(
    ...rings.map(([x, radius], i) =>
      disc(k, radius, 0.52, i % 2 ? steel : rubber, 22)
        .turn(0, 90, 0)
        .turn(0, 0, 10)
        .at(x, x * 0.16, 0),
    ),
    k.rod([-2, -0.3, 0], [1.8, 0.3, 0], 2.3, ink, 14),
    ...[-1, 1].map((s) =>
      joined(
        k.rod([-2.2, 2, s * 2.7], [0, 2.3, s * 2.5], 0.34, steel, 10),
        k.rod([0, 2.3, s * 2.5], [1.9, 2.5, s * 2.3], 0.19, bare, 8),
      ),
    ),
    hoses(
      k,
      [-1.5, -0.7, 0.1, 0.9, 1.7].map((z, i) => [
        [-2.2, -2.2, z * 1.1],
        [-0.8, -3.6 - (i % 2) * 0.7, z],
        [0.9, -3.9 - (i % 3) * 0.4, z * 0.9],
        [2.2, -2.4, z * 0.8],
      ]),
      0.2,
      rope,
    ),
  );
}

export function mast(k: Kit): Piece {
  const { bone, ink, lamp, bare, gold } = huesOf(k);
  const red = k.paint({ color: 0xb4402a, rough: 0.6 });
  const legs = (from: number, to: number, paint: number) =>
    k.fine
      ? k.lattice([0, from, 0], [0, to, 0], 0.9, 0.9, paint, { bays: 2, chord: 0.14, brace: 0.08 })
      : stock(k, 0.5, to - from, 0.5, paint).at(0, (from + to) / 2, 0);
  return joined(
    legs(0, 2.2, red),
    legs(2.2, 4.4, bone),
    k.fine && legs(4.4, 5.8, red),
    stock(k, 1.6, 0.08, 1.6, ink).at(0, 4.4, 0),
    k.block(2.6, 0.24, 0.3, bone, 0.05, 0).turn(0, 34, 0).at(0, 6, 0),
    k.rod([0, 5.8, 0], [0, 6, 0], 0.16, ink, 8),
    k
      .turn(
        [
          [0.2, 0],
          [0.2, 0.36],
          [0, 0.5],
        ],
        lamp,
        { sides: 8 },
      )
      .at(0.55, 4.45, 0.55),
    k.fine &&
      joined(
        k.rod([0.3, 4.4, -0.5], [0.4, 8.4, -0.6], 0.045, ink, 4),
        k.rod([-0.4, 4.4, 0.4], [-0.7, 7.4, 0.5], 0.045, ink, 4),
        disc(k, 0.5, 0.16, bare, 12).turn(0, 60, 0).at(-0.5, 3, -0.6),
        k
          .turn(
            [
              [0.1, 0],
              [0.62, 0.3],
              [0.56, 0.34],
              [0, 0.1],
            ],
            gold,
            { sides: 12 },
          )
          .turn(0, 0, 80)
          .at(0.6, 3.4, 0),
      ),
  );
}

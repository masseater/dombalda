import { Blueprint } from "#/forge/index.ts";
import type { Draft, Kit, Piece, V3 } from "#/forge/index.ts";

type Maker = (k: Kit) => (Piece | null)[];

const STEEL = { color: 0x8f9693, rough: 0.5, metal: 0.45 };
const ZINC = { color: 0xb4b8b5, rough: 0.42, metal: 0.6 };
const DARK = { color: 0x3a3b3a, rough: 0.7 };

const stairs: Maker = (k) => {
  const steel = k.paint(STEEL);
  const plate = k.paint({ ...STEEL, color: 0x7c827f });
  const flight = (from: V3, to: V3, z: number): (Piece | null)[] => {
    const steps = k.fine ? 8 : 2;
    const treads = Array.from({ length: steps }, (_, n) => {
      const s = (n + 0.5) / steps;
      const at: V3 = [from[0] + (to[0] - from[0]) * s, from[1] + (to[1] - from[1]) * s, z + 0.32];
      return k.block(k.fine ? 0.25 : 1, 0.03, 0.62, plate, 0, 0).at(...at);
    });
    const rails = [0, 0.64].flatMap((off) => [
      k.bar([from[0], from[1], z + off], [to[0], to[1], z + off], 0.05, 0.2, steel),
      k.rod([from[0], from[1] + 0.95, z + off], [to[0], to[1] + 0.95, z + off], 0.03, steel, 5),
    ]);
    const posts = k.fine
      ? [0.08, 0.36, 0.64, 0.92].map((s) => {
          const [x, y] = [from[0] + (to[0] - from[0]) * s, from[1] + (to[1] - from[1]) * s];
          return k.rod([x, y, z + 0.64], [x, y + 0.95, z + 0.64], 0.02, steel, 4);
        })
      : [];
    return [...treads, ...rails, ...posts];
  };
  const landing = (x: number, y: number): (Piece | null)[] => [
    k.block(0.85, 0.06, 1.42, plate, 0, 0).at(x, y, 0.68),
    ...(k.fine
      ? [
          k.rod([x - 0.42, y + 1, 1.38], [x + 0.42, y + 1, 1.38], 0.03, steel, 5),
          k.rod(
            [x + Math.sign(x) * 0.42, y + 1, 0],
            [x + Math.sign(x) * 0.42, y + 1, 1.38],
            0.03,
            steel,
            5,
          ),
        ]
      : []),
  ];
  return [
    ...flight([-1.15, 0, 0], [0.9, 1.5, 0], 0.72),
    ...landing(1.32, 1.5),
    ...flight([0.9, 1.5, 0], [-1.15, 3, 0], 0),
    ...landing(-1.57, 3),
    ...[-1.95, 1.7].map((x) => k.block(0.12, 3, 0.12, steel, 0, 0).at(x, 1.5, 1.36)),
  ];
};

const farStairs: Maker = (k) => {
  if (k.fine) return [];
  const steel = k.paint(STEEL);
  const plate = k.paint({ ...STEEL, color: 0x7c827f });
  return [
    k.bar([-1.15, 0.1, 1.04], [0.9, 1.6, 1.04], 0.66, 0.26, steel),
    k.bar([0.9, 1.6, 0.32], [-1.15, 3.1, 0.32], 0.66, 0.26, steel),
    k.block(0.85, 0.1, 1.42, plate, 0, 0).at(1.32, 1.5, 0.68),
    k.block(0.85, 0.1, 1.42, plate, 0, 0).at(-1.57, 3, 0.68),
  ];
};

const drum: Maker = (k) => {
  const shell = k.paint({ color: 0xe2dfd2, rough: 0.5, team: "first" });
  const steel = k.paint(STEEL);
  return [
    k.turn(
      k.fine
        ? [
            [0, 0.55],
            [0.74, 0.55],
            [0.78, 0.62],
            [0.78, 0.98],
            [0.82, 1],
            [0.82, 1.06],
            [0.78, 1.08],
            [0.78, 1.5],
            [0.82, 1.52],
            [0.82, 1.58],
            [0.78, 1.6],
            [0.78, 2],
            [0.7, 2.16],
            [0.42, 2.3],
            [0.2, 2.34],
            [0.2, 2.44],
            [0, 2.44],
          ]
        : [
            [0.79, 0.55],
            [0.79, 2.02],
            [0.42, 2.3],
            [0, 2.38],
          ],
      shell,
      { sides: 16 },
    ),
    ...[
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
    ].map(([x = 0, z = 0]) => k.block(0.09, 0.55, 0.09, steel, 0, 0).at(x, 0.27, z)),
    k.block(1.3, 0.09, 1.3, steel, 0, 0).at(0, 0.5, 0),
    k.fine
      ? k.tube(
          [
            [0.78, 0.8, 0.2],
            [1, 0.8, 0.2],
            [1, 0, 0.2],
          ],
          0.045,
          steel,
          { sides: 6 },
        )
      : null,
  ];
};

const cooler: Maker = (k) => {
  const shell = k.paint({ color: 0xc9cfc8, rough: 0.55 });
  const dark = k.paint(DARK);
  const steel = k.paint(STEEL);
  const blades = k.fine
    ? Array.from({ length: 6 }, (_, n) =>
        k
          .block(0.95, 0.03, 0.24, steel, 0, 0)
          .at(0.55, 0, 0)
          .turn(16, n * 60, 0)
          .at(0, 2.62, 0),
      )
    : [];
  return [
    k.turn(
      k.fine
        ? [
            [1.02, 0.3],
            [1.34, 0.42],
            [1.42, 0.8],
            [1.42, 1.5],
            [1.2, 2.2],
            [1.1, 2.5],
            [1.1, 2.86],
            [1.2, 2.9],
            [1.04, 2.9],
            [1.02, 2.5],
            [0, 2.46],
          ]
        : [
            [1.3, 0.1],
            [1.42, 1.5],
            [1.12, 2.5],
            [1.12, 2.9],
            [0, 2.5],
          ],
      shell,
      { sides: 22 },
    ),
    ...(k.fine
      ? [
          k.turn(
            [
              [1.08, 0.12],
              [1.08, 0.36],
            ],
            dark,
            { sides: 16 },
          ),
          k.turn(
            [
              [1.3, 0],
              [1.3, 0.14],
              [0, 0.14],
            ],
            shell,
            { sides: 16 },
          ),
          ...blades,
          k.turn(
            [
              [0.2, 2.5],
              [0.2, 2.74],
              [0, 2.74],
            ],
            steel,
            { sides: 8 },
          ),
          k.tube(
            [
              [1.38, 1.1, 0],
              [1.75, 1.1, 0],
              [1.75, 0.15, 0],
              [2.4, 0.15, 0],
            ],
            0.09,
            steel,
            { sides: 7 },
          ),
        ]
      : []),
  ];
};

const antenna: Maker = (k) => {
  const zinc = k.paint(ZINC);
  const arms = k.fine ? [0.1, 0.42, 0.7, 0.96, 1.2, 1.42] : [0.1, 0.7, 1.42];
  return [
    k.rod([0, 0, 0], [0, 3.3, 0], 0.028, zinc, 5),
    k.rod([-0.3, 2.9, 0], [1.3, 2.9, 0], 0.018, zinc, 4),
    ...arms.map((x, n) =>
      k.rod([x - 0.2, 2.9, -0.46 + n * 0.035], [x - 0.2, 2.9, 0.46 - n * 0.035], 0.013, zinc, 3),
    ),
    k.rod([-0.05, 2.35, -0.4], [-0.05, 2.35, 0.75], 0.016, zinc, 4),
    ...(k.fine
      ? [
          ...[-0.35, -0.05, 0.2, 0.45, 0.68].map((z) =>
            k.rod([-0.32, 2.35, z], [0.22, 2.35, z], 0.012, zinc, 3),
          ),
          ...[
            [1.4, 0.9],
            [-1.3, 1],
            [0.1, -1.5],
          ].map(([x = 0, z = 0]) => k.rod([0, 2.1, 0], [x, 0.02, z], 0.008, zinc, 3)),
        ]
      : []),
  ];
};

const vent: Maker = (k) => {
  const zinc = k.paint(ZINC);
  const pale = k.paint({ color: 0xb0ada2, rough: 0.8 });
  return [
    k.block(0.72, 0.42, 0.72, pale, 0.02, 0).at(0, 0.21, 0),
    k.turn(
      [
        [0.22, 0.42],
        [0.22, 0.72],
        [0.4, 0.78],
        [0.5, 0.92],
        [0.46, 1.08],
        [0.28, 1.2],
        [0, 1.24],
      ],
      zinc,
      { sides: 14, smooth: 50 },
    ),
    ...(k.fine
      ? Array.from({ length: 12 }, (_, n) =>
          k
            .block(0.03, 0.3, 0.07, zinc, 0, 0)
            .at(0.47, 0.92, 0)
            .turn(0, n * 30, 0),
        )
      : []),
  ];
};

const bike: Maker = (k) => {
  const frame = k.paint({ color: 0x9aa3a6, rough: 0.35, metal: 0.4, team: "first" });
  const dark = k.paint(DARK);
  const zinc = k.paint(ZINC);
  const ring = (x: number) => {
    const sides = k.fine ? 14 : 7;
    const path = Array.from({ length: sides + 1 }, (_, n): V3 => {
      const a = (n / sides) * Math.PI * 2;
      return [x + Math.cos(a) * 0.32, 0.34 + Math.sin(a) * 0.32, 0];
    });
    if (k.fine) return k.tube(path, 0.025, dark, { sides: 4, caps: false });
    return k.loft(
      [path.map(([u, v]): V3 => [u, v, -0.02]), path.map(([u, v]): V3 => [u, v, 0.02])],
      dark,
      { caps: false },
    );
  };
  return [
    ring(-0.52),
    ring(0.52),
    k.rod([-0.1, 0.36, 0], [-0.22, 0.86, 0], 0.025, frame, 4),
    k.rod([-0.18, 0.7, 0], [0.4, 0.78, 0], 0.025, frame, 4),
    k.rod([0.52, 0.34, 0], [0.38, 0.96, 0], 0.022, frame, 4),
    ...(k.fine
      ? [
          k.rod([-0.52, 0.34, 0], [-0.1, 0.36, 0], 0.02, frame, 4),
          k.rod([-0.1, 0.36, 0], [0.4, 0.74, 0], 0.025, frame, 4),
          k.rod([0.36, 0.98, -0.26], [0.36, 0.98, 0.26], 0.018, zinc, 4),
          k.block(0.26, 0.06, 0.15, dark, 0, 0).at(-0.24, 0.9, 0),
        ]
      : []),
    k.block(0.32, 0.22, 0.36, zinc, 0, 0).at(0.62, 0.84, 0),
  ];
};

const LUMPS = 14;
function leafy(k: Kit, paint: number, at: V3, size: V3, turn: number): Piece {
  const [rows, sides] = k.fine ? [6, 10] : [3, 6];
  const rings = Array.from({ length: rows + 1 }, (_, i) => {
    const tilt = (i / rows - 0.5) * Math.PI;
    return Array.from({ length: sides }, (_, j): V3 => {
      const a = (j / sides) * Math.PI * 2 + turn;
      const lump = 1 + Math.sin(a * 3 + i * 1.7 + turn) * 0.11 + (k.dice() - 0.5) * 0.26;
      const c = Math.max(0.05, Math.cos(tilt)) * lump;
      return [
        at[0] + Math.cos(a) * c * size[0],
        at[1] + Math.sin(tilt) * size[1] * lump,
        at[2] + Math.sin(a) * c * size[2],
      ];
    });
  });
  return k.loft(rings, paint, { smooth: 26 });
}

const pine: Maker = (k) => {
  const bark = k.paint({ color: 0x4a3828, rough: 0.95 });
  const leaf = k.paint({ color: 0x3a5230, rough: 0.95 });
  const pale = k.paint({ color: 0x4c653a, rough: 0.95 });
  const pads: readonly (readonly [number, number, number, number])[] = [
    [0.75, 1.5, 0.2, 0.75],
    [-0.7, 1.9, -0.25, 0.7],
    [0.3, 2.4, 0.5, 0.62],
    [-0.35, 2.8, 0.1, 0.62],
    [0.15, 3.35, -0.05, 0.55],
  ];
  return [
    k.tube(
      [
        [0, 0, 0],
        [0.12, 0.8, 0.05],
        [-0.1, 1.7, 0],
        [0.12, 2.5, 0.06],
        [0.1, 3.2, 0],
      ],
      (s) => 0.14 - s * 0.09,
      bark,
      { sides: 7 },
    ),
    ...pads.flatMap(([x, y, z, r], n) => [
      k.rod([0, y - 0.25, 0], [x * 0.8, y - 0.05, z * 0.8], 0.045, bark, 5),
      leafy(k, n % 2 ? pale : leaf, [x, y, z], [r, r * 0.36, r], n * 2),
    ]),
  ];
};

const shrub: Maker = (k) => {
  const leaf = [0x46602f, 0x55703a, 0x3c5429].map((color) => k.paint({ color, rough: 0.95 }));
  return Array.from({ length: k.fine ? LUMPS / 2 : 3 }, (_, n) => {
    const a = n * 2.4;
    const far = n ? 0.34 : 0;
    return leafy(
      k,
      leaf[n % 3]!,
      [Math.cos(a) * far, 0.42 + (n % 3) * 0.12, Math.sin(a) * far],
      [0.44, 0.4, 0.44],
      n,
    );
  });
};

const PARTS = {
  stairs,
  "stairs-far": farStairs,
  drum,
  cooler,
  antenna,
  vent,
  bike,
  pine,
  shrub,
} as const;

const draft: Draft = (k) => {
  const b = new Blueprint("town-gear", k);
  b.wear = 0.35;
  b.shading = { least: 3.4 };
  Object.entries(PARTS).forEach(([name, make], n) => {
    b.joint(name, "root", [n * 9, 0, 0]).put(name, ...make(k));
  });
  return b;
};

export default draft;

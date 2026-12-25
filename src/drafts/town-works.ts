import { Blueprint } from "#/forge/index.ts";
import type { Draft, Kit, Piece, V3 } from "#/forge/index.ts";

type Maker = (k: Kit) => (Piece | null)[];

const MIDDLE = 13;
const ROUND = 9.6;

const profile = (from: number, to: number, steps: number): [number, number][] =>
  Array.from({ length: steps + 1 }, (_, n) => {
    const a = from + ((to - from) * n) / steps;
    return [Math.max(0, Math.cos(a)) * ROUND, MIDDLE + Math.sin(a) * ROUND];
  });

const gas: Maker = (k) => {
  const shell = k.paint({ color: 0xbfcabd, rough: 0.42, metal: 0.1 });
  const band = k.paint({ color: 0x6f8f80, rough: 0.5 });
  const steel = k.paint({ color: 0x9fa9a2, rough: 0.5, metal: 0.4 });
  const grey = k.paint({ color: 0xa19c90, rough: 0.9 });
  const legs = 12;
  const spot = (n: number, y: number, far = ROUND + 0.15): V3 => {
    const a = ((n + 0.5) / legs) * Math.PI * 2;
    return [Math.cos(a) * far, y, Math.sin(a) * far];
  };
  const seams = k.fine
    ? Array.from({ length: 9 }, (_, n) => {
        const path = profile(-1.35, 1.35, 16).map(([r, y]): V3 => [r + 0.02, y, 0]);
        return k.tube(path, 0.035, band, { sides: 4, caps: false }).turn(0, n * 40, 0);
      })
    : [];
  const climb = Array.from({ length: k.fine ? 44 : 14 }, (_, n): V3 => {
    const s = n / (k.fine ? 43 : 13);
    const tilt = -0.35 + s * 1.75;
    const a = s * 3.4;
    const r = Math.max(1.6, Math.cos(tilt) * ROUND + 0.75);
    return [Math.cos(a) * r, MIDDLE + Math.sin(tilt) * ROUND + 0.3, Math.sin(a) * r];
  });
  return [
    k.turn(profile(-Math.PI / 2, Math.PI / 2, k.fine ? 18 : 10), shell, { sides: 36 }),
    k.turn(
      [
        [ROUND + 0.02, MIDDLE - 0.5],
        [ROUND + 0.1, MIDDLE - 0.5],
        [ROUND + 0.1, MIDDLE + 0.5],
        [ROUND + 0.02, MIDDLE + 0.5],
      ],
      band,
      { sides: 36 },
    ),
    ...seams,
    ...Array.from({ length: legs }, (_, n) =>
      k.rod(spot(n, 0.3), spot(n, MIDDLE + 0.4), 0.36, steel, 10),
    ),
    ...Array.from({ length: legs }, (_, n) =>
      k
        .turn(
          [
            [0.8, 0.3],
            [0.8, 0.9],
            [0.55, 1.1],
            [0, 1.1],
          ],
          grey,
          { sides: 10 },
        )
        .at(...spot(n, 0)),
    ),
    ...Array.from({ length: legs }, (_, n) => [
      k.rod(spot(n, 1.6), spot(n + 1, MIDDLE - 1.6), 0.07, steel, 5),
      k.rod(spot(n + 1, 1.6), spot(n, MIDDLE - 1.6), 0.07, steel, 5),
    ]).flat(),
    k.tube(climb, 0.32, steel, { sides: 4 }),
    ...(k.fine
      ? [
          k.tube(
            climb.map(([x, y, z]): V3 => [x * 1.05, y + 1.1, z * 1.05]),
            0.04,
            steel,
            { sides: 4 },
          ),
        ]
      : []),
    k.turn(
      [
        [1.7, MIDDLE + ROUND + 0.1],
        [1.7, MIDDLE + ROUND + 0.22],
        [0, MIDDLE + ROUND + 0.22],
      ],
      steel,
      { sides: 14 },
    ),
    ...[0, 60, 120, 180, 240, 300].map((turn) =>
      k
        .rod([1.65, MIDDLE + ROUND + 0.2, 0], [1.65, MIDDLE + ROUND + 1.3, 0], 0.04, steel, 4)
        .turn(0, turn, 0),
    ),
    k.turn(
      [
        [1.62, MIDDLE + ROUND + 1.26],
        [1.7, MIDDLE + ROUND + 1.26],
        [1.7, MIDDLE + ROUND + 1.34],
        [1.62, MIDDLE + ROUND + 1.34],
      ],
      steel,
      { sides: 14 },
    ),
    k.rod([0, 0.6, 0], [0, MIDDLE - ROUND + 0.3, 0], 0.4, steel, 10),
    k.tube(
      [
        [0, 1, 0],
        [6, 1, 0],
        [6, 1, 11],
        [11, 1, 11],
      ],
      0.3,
      band,
      { sides: 8 },
    ),
    k.block(3.2, 2.2, 2, grey, 0.05).at(8.4, 1.4, -8.2),
  ];
};

const wire: Maker = (k) => {
  const steel = k.paint({ color: 0x7f8a86, rough: 0.55, metal: 0.4 });
  const white = k.paint({ color: 0xd9d6cb, rough: 0.35 });
  const sides = [-4.75, 4.75];
  return [
    ...sides.map((z) =>
      k.lattice([0, -1, z], [0, 7.4, z], 0.36, 0.36, steel, {
        bays: 8,
        chord: 0.07,
        brace: 0.035,
        style: "zigzag",
      }),
    ),
    k.lattice([0, 7, -4.75], [0, 7, 4.75], 0.4, 0.5, steel, {
      bays: 9,
      chord: 0.07,
      brace: 0.035,
      style: "zigzag",
    }),
    ...[-1.9, 1.9].flatMap((z) => [
      k.rod([0, 6.75, z], [0, 5.8, z], 0.04, steel, 5),
      k
        .turn(
          [
            [0, 0],
            [0.09, 0.02],
            [0.05, 0.1],
            [0.09, 0.14],
            [0.05, 0.22],
            [0.09, 0.26],
            [0, 0.3],
          ],
          white,
          { sides: 8 },
        )
        .at(0, 5.6, z),
      k.rod([0, 5.55, z], [0, 5.12, z + 0.5], 0.025, steel, 4),
    ]),
    ...sides.map((z) => k.rod([0, 7.4, z], [0, 8.4, z], 0.04, steel, 4)),
  ];
};

const draft: Draft = (k) => {
  const b = new Blueprint("town-works", k);
  b.wear = 0.4;
  b.joint("gas", "root", [0, 0, 0]).put("gas", ...gas(k));
  b.joint("wire", "root", [24, 0, 0]).put("wire", ...wire(k));
  return b;
};

export default draft;

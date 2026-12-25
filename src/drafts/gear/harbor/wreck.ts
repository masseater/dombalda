import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import { HIGH, LONG, WIDE } from "../container.ts";
import { chiller, gaping, tank } from "./cargo.ts";
import { crushed, dented } from "./crush.ts";
import type { Dent } from "./crush.ts";
import { axle } from "./leg.ts";
import { dressed, hazard } from "./livery.ts";
import { hoses, huesOf, sheaves, stock, strut } from "./steel.ts";
import { hookBlock, reel } from "./trunk.ts";

const mauled = (k: Kit, piece: Piece, dent: Dent, most = 1.6) =>
  crushed(piece, dented(dent), k.fine ? most : 9);

const RAGGED: readonly P2[] = [
  [0, -1.18],
  [0.34, -1.1],
  [0.16, -0.72],
  [0.82, -0.5],
  [0.3, -0.16],
  [0.52, 0.2],
  [1.02, 0.42],
  [0.36, 0.74],
  [0.6, 1.16],
  [0, 1.18],
];

const ragged = (k: Kit, paint: number, turn: number): Piece | null =>
  k.fine ? k.prism(RAGGED, 0.05, paint, { bevel: 0, wear: 0 }).turn(0, turn, 0) : null;

const SPILT: readonly { at: V3; turn: V3; size: V3 }[] = [
  { at: [3.6, -1.2, 0.5], turn: [8, 24, -6], size: [0.9, 0.7, 1.1] },
  { at: [3.1, -1.1, -0.6], turn: [-14, -18, 12], size: [0.8, 0.8, 0.8] },
  { at: [4.4, -1.35, -0.2], turn: [0, 51, 0], size: [1, 0.5, 0.8] },
];

function box(k: Kit): Piece {
  const paper = k.paint({ color: 0xa57d4e, rough: 0.9 });
  const shut = { long: LONG.twenty, ...dressed(k, "futo", LONG.twenty, 480117) };
  const dent = { at: 0.35, fold: 17, pinch: 0.85, twist: 3.4, corner: 0.75 };
  return joined(
    mauled(k, gaping(k, shut, 118), dent),
    ...SPILT.map(({ at, turn, size }) =>
      k
        .block(...size, paper, 0.04, 0)
        .turn(...turn)
        .at(...at),
    ),
  );
}

const DEEP = 3.2;

function cooler(k: Kit): Piece {
  const { silver, ink, rope } = huesOf(k);
  const foam = k.paint({ color: 0xc7a866, rough: 0.95 });
  const [y, z] = [HIGH / 2 - 0.08, WIDE / 2 - 0.08];
  const lining = (paint: number, inset: number, long: number) =>
    joined(
      ...[-1, 1].flatMap((s) => [
        stock(k, long, 0.12, WIDE - 0.3, paint, 0).at(DEEP - long / 2, s * (y - inset), 0),
        stock(k, long, HIGH - 0.3, 0.12, paint, 0).at(DEEP - long / 2, 0, s * (z - inset)),
      ]),
    );
  const whole = joined(
    chiller(k, "fan", { serial: 410311, deep: DEEP }),
    ragged(k, silver, 8)?.at(DEEP, 0, z),
    ragged(k, silver, -14)?.flip("y").at(DEEP, 0, -z),
    ragged(k, silver, 18)?.turn(-90, 0, 0).at(DEEP, y, 0),
    k.fine && lining(foam, 0.1, 0.9),
    stock(k, 0.06, HIGH - 0.4, WIDE - 0.4, ink, 0).at(DEEP - 0.8, 0, 0),
  ).at(-DEEP / 2, 0, 0);
  return joined(
    mauled(k, whole, { at: 0.7, fold: -11, pinch: 0.5, twist: 3, corner: 0 }),
    hoses(
      k,
      [-0.5, 0.1, 0.5].map((side, i) => [
        [0.9, 0.5 - i * 0.3, side],
        [2, 0.2 - i * 0.2, side * 1.3],
        [2.5 + i * 0.3, -0.9, side * 1.8 + 0.2],
        [3.1 + i * 0.4, -1.25, side * 2 + 0.5],
      ]),
      0.08,
      rope,
    ),
  );
}

function wheels(k: Kit): Piece {
  const { first, deep, steel, gold, bare, rope } = huesOf(k);
  const beam: P2[] = [
    [-2.6, -0.5],
    [1.9, -0.5],
    [2.4, -0.1],
    [2, 0.2],
    [2.5, 0.5],
    [1, 1.1],
    [-1, 1.1],
    [-2.6, 0.3],
  ];
  const wing: P2[] = [
    [-2.8, 0],
    [-2.2, 0.9],
    [-1.5, 1.1],
    [0.7, 1.05],
    [1.5, 1.5],
    [2.6, 2.5],
    [2.7, 2.38],
    [1.6, 1.3],
    [0.8, 0.9],
    [-1.45, 0.94],
    [-2.05, 0.76],
    [-2.66, -0.06],
  ];
  return joined(
    axle(k).at(-1.3, -0.3, 0),
    axle(k).turn(9, 17, 0).at(1.35, -0.2, 0.1),
    k.prism(beam, 1, deep, { bevel: 0.08, wear: 0.18 }),
    k.prism(wing, 1.3, first, { bevel: 0.02, wear: 0 }).at(0, 0.32, 1.22),
    k
      .prism(wing.slice(0, 4).concat(wing.slice(8)), 1.3, first, { bevel: 0.02, wear: 0 })
      .turn(-16, 0, 4)
      .at(0, 0.4, -1.3),
    k.block(1.2, 0.9, 1.7, steel, 0.06, 0.12).at(0, 1.3, 0),
    strut(k, [0.2, 1.5, 0.4], [1.5, 2.9, 0.7], 0.34, 0.34, steel),
    k.fine && k.rod([-0.3, 1.6, -0.4], [-1.5, 2.6, -0.9], 0.24, bare, 10),
    stock(k, 0.16, 0.7, 3.4, gold).turn(0, 0, 24).at(-3, -0.2, 0.2),
    k.fine && k.plate(hazard(3.3, 0.6)).turn(0, -90, 0).turn(0, 0, 24).at(-3.1, -0.2, 0.2),
    hoses(
      k,
      [
        [
          [0.6, 1.5, -0.3],
          [1.4, 2.1, -0.8],
          [2.3, 1.2, -1.2],
          [2.7, -0.6, -1.4],
        ],
      ],
      0.12,
      rope,
    ),
  );
}

function arm(k: Kit): Piece {
  const { first, steel, gold, rope } = huesOf(k);
  const cheek: P2[] = [
    [-1.1, -0.85],
    [0.5, -0.95],
    [1.15, -0.3],
    [1.15, 0.4],
    [0.5, 0.95],
    [-1.1, 0.85],
  ];
  const long = 6.2;
  const body = joined(
    k.lattice([-long / 2, 0, 0], [long / 2 - 0.4, 0, 0], 1.7, 1.6, first, {
      bays: 4,
      chord: 0.28,
      brace: 0.16,
    }),
    sheaves(k, 2, 0.95, 0.42, steel).at(long / 2 + 0.2, 0, 0),
    ...[-1, 1].map((s) =>
      k.prism(cheek, 0.14, gold, { bevel: 0.03, wear: 0 }).at(long / 2, 0, s * 0.62),
    ),
    k.fine && k.plate(hazard(1.5, 1.1)).at(long / 2 - 0.1, 0, 0.71),
  );
  return joined(
    mauled(k, body, { at: -0.7, fold: 19, pinch: 0, twist: 5, corner: 0 }),
    hookBlock(k, 1.3).grow(1.25).turn(0, 0, 58).at(2.5, -0.5, 0.9),
    k.hose(
      [
        [2.9, 0.3, 0.2],
        [1.6, 1.4, 0.7],
        [-0.4, 1.3, 1.5],
        [-2, -0.4, 1.7],
        [-0.8, -1.1, 2.2],
        [1, -1.1, 1.8],
      ],
      0.09,
      rope,
      14,
    ),
  );
}

function vat(k: Kit): Piece {
  const { gold } = huesOf(k);
  const dent = { at: -0.8, fold: 7, pinch: 0.62, twist: 2, corner: 0.5 };
  return mauled(k, tank(k, gold, 560148), dent, 2.4);
}

function drum(k: Kit): Piece {
  const { rope, steel, deep } = huesOf(k);
  const coil = Array.from({ length: 19 }, (_, i): V3 => {
    const a = i * 0.62;
    const wide = 1.7 + i * 0.13;
    return [Math.cos(a) * wide, 0.32 - i * 0.075, Math.sin(a) * wide * 0.86];
  });
  return joined(
    reel(k).turn(68, 0, 0),
    k.block(1.5, 0.9, 1, deep, 0.08, 0.14).turn(14, 30, 0).at(0.2, -0.75, -0.2),
    strut(k, [0, 0, 0], [-1.3, -1.1, -1.4], 0.3, 0.3, steel),
    k.fine ? k.tube(coil, 0.13, rope, { sides: 6 }) : null,
  );
}

export const WRECKS = { box, cooler, wheels, arm, vat, drum } satisfies Record<
  string,
  (k: Kit) => Piece
>;

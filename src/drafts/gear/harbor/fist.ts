import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece } from "#/forge/index.ts";
import { container, LONG } from "../container.ts";
import { dressed, hazard, told } from "./livery.ts";
import { disc, hoses, huesOf, sheaves, stock } from "./steel.ts";

export const KNUCKLE = -5;
export const HINGE = [1.12, -1.55, 0] as const;
export const THUMB = [0, -1.6, -2.95] as const;

const HOOK: readonly P2[] = [
  [0.6, -1.2],
  [1.45, -0.92],
  [2.1, -1.3],
  [2.42, -2.05],
  [2.42, -3.7],
  [2.16, -4.62],
  [1.6, KNUCKLE],
  [0.7, KNUCKLE],
  [0.66, -4.78],
  [1.28, -4.7],
  [1.44, -4.36],
  [1.44, -2.15],
  [1.2, -1.92],
  [0.6, -1.92],
];

const PLAIN: readonly P2[] = [
  [0.6, -1.2],
  [2.1, -1.3],
  [2.42, -3.7],
  [1.6, KNUCKLE],
  [0.7, KNUCKLE],
  [1.44, -4.2],
  [1.44, -2.1],
  [0.6, -1.92],
];

function hook(k: Kit, wide: number): Piece {
  const { chalk, ink, bare } = huesOf(k);
  const low =
    k.fine &&
    k
      .plate(hazard(wide * 0.86, 1.3))
      .turn(0, 90, 0)
      .at(2.44, -2.95, 0);
  return joined(
    k.prism(k.fine ? HOOK : PLAIN, wide, chalk, { bevel: 0.1, wear: 0.16 }),
    low,
    disc(k, 0.4, wide + 0.2, ink, 10).at(1.42, -1.5, 0),
    k.fine &&
      k.prism(
        [
          [1.52, -4.35],
          [2.3, -4.35],
          [2.2, -4.72],
          [1.62, -5.06],
          [0.68, -5.06],
          [0.7, -4.92],
          [1.5, -4.9],
        ],
        wide * 0.8,
        bare,
        { bevel: 0.04, wear: 0 },
      ),
  );
}

export function fingers(k: Kit): Piece {
  const all = [-2.27, -0.76, 0.76, 2.27].map((z, i) =>
    hook(k, 1.22).at(i % 3 ? 0.06 : -0.06, 0, z),
  );
  return joined(...all);
}

export function thumb(k: Kit): Piece {
  return hook(k, 1.4).turn(0, 90, 0).at(0.1, 0, -1.82);
}

export function spreader(k: Kit, firm: "right" | "left", serial: number): Piece {
  const { chalk, ink, steel, bare, rope } = huesOf(k);
  const notice = told(3, 0.62, [
    { text: "吊具 20-40 ft", at: [0.98, 0.32], size: 0.32, fill: "#17181a", weight: 900 },
    {
      text: "SWL 41 t",
      at: [2.38, 0.33],
      size: 0.32,
      fill: "#17181a",
      letters: "latin",
      weight: 900,
    },
  ]);
  const front = k.block(1.9, 0.76, 3.2, chalk, 0.08, 0.14).at(0, -0.94, 0);
  const box = { long: LONG.twenty, ...dressed(k, firm, LONG.twenty, serial) };
  return joined(
    k.turn(
      [
        [0, -0.62],
        [1.34, -0.62],
        [1.34, -0.3],
        [1.12, -0.3],
        [1.12, 0.1],
        [0, 0.1],
      ],
      steel,
      { sides: 18 },
    ),
    front,
    k.fine && k.plate(notice).turn(0, 90, 0).at(0.97, -0.94, 0),
    k.fine && k.plate(notice).turn(0, -90, 0).at(-0.97, -0.94, 0),
    k.block(1.35, 0.8, 4.8, steel, 0.08, 0.14).at(0, -1.68, 0),
    ...[-1, 1].flatMap((s) => [
      stock(k, 0.4, 0.44, 6, bare).at(s * 0.4, -1.72, 0),
      k.block(2.62, 0.52, 0.5, steel, 0.06, 0).at(0, -1.86, s * 2.86),
      ...[-1, 1].map((e) => stock(k, 0.36, 0.46, 0.4, ink).at(e * 1.1, -2.02, s * 2.86)),
      sheaves(k, 1, 0.62, 0.3, steel).at(-0.35, -0.42, s * 1.32),
    ]),
    hoses(
      k,
      [-1, 1].map((s) => [
        [-0.7, 0.2, s * 0.5],
        [-1.35, -0.3, s * 0.9],
        [-1.3, -1.2, s * 1.5],
        [-0.66, -1.6, s * 1.9],
      ]),
      0.1,
      rope,
    ),
    container(k, box).turn(0, -90, 0).at(0, -3.42, 0),
  );
}

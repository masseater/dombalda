import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece } from "#/forge/index.ts";
import { container, HIGH, LONG, WIDE } from "../container.ts";
import { dressed } from "./livery.ts";
import type { FirmName } from "./livery.ts";
import { disc, hoses, huesOf, sheaves, stock, strut, worklight } from "./steel.ts";

const round = (x: number, y: number, rx: number, ry: number, sides: number): P2[] =>
  Array.from({ length: sides }, (_, i) => {
    const a = ((i + 0.5) / sides) * Math.PI * 2;
    return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
  });

export function boom(k: Kit, long: number): Piece {
  const { bone, steel, ink, rope } = huesOf(k);
  const web: P2[] = [
    [-1.3, -1.1],
    [1.2, -1.5],
    [long * 0.55, -1.5],
    [long + 0.3, -1.15],
    [long + 0.95, -0.4],
    [long + 0.95, 0.5],
    [long + 0.2, 1.15],
    [long * 0.6, 1.3],
    [1, 1.5],
    [-1.3, 1.1],
  ];
  const holes = k.fine
    ? [
        round(1.7, 0, 0.78, 0.86, 10),
        round(long * 0.5, 0, 0.72, 0.8, 10),
        round(long * 0.76, 0, 0.55, 0.62, 10),
      ]
    : [];
  const plates = [-1, 1].map((s) =>
    k.prism(web, 0.26, bone, { bevel: 0.05, wear: 0.16, holes }).at(0, 0, s * 1.05),
  );
  const lacing = [1.34, -1.34].flatMap((y) =>
    Array.from({ length: k.fine ? 4 : 1 }, (_, i) => {
      const [a, b] = [0.6 + i * (long / 4.4), 0.6 + (i + 1) * (long / 4.4)];
      const side = i % 2 ? 1 : -1;
      return [
        stock(k, 0.26, 0.2, 1.95, bone).at(a, y, 0),
        k.fine && strut(k, [a, y, side * 0.95], [b, y, -side * 0.95], 0.18, 0.18, bone),
      ];
    }).flat(),
  );
  return joined(
    ...plates,
    ...lacing,
    sheaves(k, 3, 1.5, 0.5, steel),
    disc(k, 0.7, 2.7, ink, 12),
    stock(k, long * 0.6, 0.5, 0.5, ink, 0.2).at(long * 0.45, 0, 0),
    hoses(
      k,
      [-0.5, 0, 0.5].map((z) => [
        [0.6, 1.66, z],
        [long * 0.3, 1.84 + z * 0.1, z * 1.1],
        [long * 0.7, 1.7, z * 1.1],
        [long + 0.2, 1.5, z * 0.8],
        [long + 1.1, 1.2, z * 0.8],
      ]),
      0.11,
      rope,
    ),
  );
}

export function forearm(k: Kit, long: number): Piece {
  const { bone, steel, ink, gold, rope } = huesOf(k);
  const cheek: P2[] = [
    [-1, -1.9],
    [0.3, -2.15],
    [1.2, -1.2],
    [1.9, -1.1],
    [1.9, 1.1],
    [0.8, 1.1],
    [-0.7, 0.85],
    [-0.95, 0],
  ];
  const cradle = (x: number) =>
    joined(
      ...[-1, 1].flatMap((s) => [
        stock(k, 0.3, 0.34, 4.4, steel).at(x, s * 1.18, 0.6),
        stock(k, 0.3, 4.8, 0.34, steel).at(x + 0.32, 0, s * 1.18),
      ]),
    );
  return joined(
    k.lattice([1.4, 0, 0], [long - 0.7, 0, 0], 1.9, 1.9, bone, {
      bays: 3,
      chord: 0.38,
      brace: 0.22,
      style: "zigzag",
    }),
    ...[-1, 1].map((s) =>
      k.prism(cheek, 0.24, bone, { bevel: 0.05, wear: 0.14 }).at(0, 0, s * 1.42),
    ),
    sheaves(k, 3, 1.02, 0.42, steel).at(-0.1, -1.5, 0),
    disc(k, 0.58, 3.4, ink, 12),
    ...(k.fine ? [2.2, 6.4] : []).map(cradle),
    worklight(k, [long - 0.8, 0, 1.1], [long - 0.5, 0.1, 4.9], [1.4, 0, 3.6], 1.15),
    worklight(k, [long - 0.8, 1, 0], [long - 0.5, 4.8, 0.1], [1.4, 3.8, 0], 1.15),
    worklight(k, [long - 0.8, -1, 0], [long - 0.4, -5.1, 0.2], [0.8, -3.7, 0.1], 1.25),
    worklight(k, [long - 0.8, -1, 0.4], [long - 0.6, -2.5, 0.6], [long + 4, -1.6, 0.4]),
    worklight(k, [long - 0.8, 1, 0.8], [long - 0.7, 2.3, 1.2], [long + 4, 1.4, 0.8]),
    k.block(0.8, 2.3, 2.3, gold, 0.1, 0.16).at(long - 0.75, 0, 0),
    k
      .turn(
        [
          [0, 0],
          [1.2, 0],
          [1.2, 0.7],
          [0, 0.7],
        ],
        steel,
        { sides: 16 },
      )
      .turn(0, 0, -90)
      .at(long - 0.4, 0, 0),
    hoses(
      k,
      [-0.4, 0.05, 0.45].map((z) => [
        [0.4, 0.5, z],
        [2.4, 0.55, z],
        [5, 0.4, z * 1.3],
        [long - 1, 0.7, z],
      ]),
      0.13,
      rope,
    ),
  );
}

export interface Sleeve {
  firm: FirmName;
  serial: number;
  side: "outer" | "front" | "rear";
  shift: number;
  slip: number;
  lean?: number;
}

const FACE = { outer: 0, front: -90, rear: 90 } as const;
const OVER = 180;

export function sleeve(k: Kit, long: number, spec: Sleeve): Piece {
  const { firm, serial, side, shift, slip, lean = 0 } = spec;
  const { ink } = huesOf(k);
  const size = LONG.forty;
  const box = container(k, { long: size, ...dressed(k, firm, size, serial) });
  const band = (x: number) =>
    joined(
      ...[-1, 1].flatMap((s) => [
        stock(k, 0.2, HIGH + 0.12, 0.05, ink, 0.2).at(x, 0, s * (WIDE / 2 + 0.03)),
        stock(k, 0.2, 0.05, WIDE + 0.12, ink, 0.2).at(x, s * (HIGH / 2 + 0.03), 0),
      ]),
    );
  const [out, front] = side === "outer" ? [2.42, shift] : [shift, side === "front" ? 2.7 : -2.7];
  return joined(box, k.fine && band(-2.6), k.fine && band(3.1))
    .turn(side === "outer" && shift < 0 ? OVER : FACE[side], 0, 0)
    .turn(0, 0, lean)
    .at(long - 1.1 - slip - size / 2, front, out);
}

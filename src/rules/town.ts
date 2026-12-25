import { clamp } from "#/math.ts";
import { diceOf } from "./dice.ts";
import type { Dice } from "./dice.ts";

export const LOT_KINDS = [
  "house",
  "shop",
  "pencil",
  "flat",
  "office",
  "high",
  "depart",
  "depot",
  "gas",
  "rail",
] as const;
export type LotKind = (typeof LOT_KINDS)[number];

export interface Lot {
  id: number;
  kind: LotKind;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  mass: number;
  hp: number;
}

export const AVENUE = 24;
export const EDGE = { x: 346, z: 180 } as const;
export const STREETS = { x: [66, 132, 198, 264], z: [78, 138], half: 7 } as const;
export const RAIL = { z: 78, high: 9.5, wide: 9, span: 22 } as const;
export const PLAZA = { x: 34, z: 70 } as const;
export const WHEEL = { x: 0, z: 132, radius: 48 } as const;

type Range = readonly [low: number, high: number];
const SIZES: Record<Exclude<LotKind, "rail" | "gas">, { w: Range; h: Range }> = {
  house: { w: [9, 11.5], h: [6.2, 8.6] },
  shop: { w: [10, 14], h: [10, 17] },
  pencil: { w: [8, 11], h: [21, 33] },
  flat: { w: [28, 40], h: [27, 42] },
  office: { w: [21, 28], h: [32, 58] },
  high: { w: [26, 30], h: [78, 112] },
  depart: { w: [36, 44], h: [30, 38] },
  depot: { w: [28, 40], h: [9, 13] },
};

interface Plot {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

type Draft = Omit<Lot, "id" | "mass" | "hp">;

function filled(plot: Plot, kinds: readonly LotKind[], dice: Dice): Draft[] {
  const out: Draft[] = [];
  const d = plot.z1 - plot.z0;
  let x = plot.x0;
  while (plot.x1 - x > 7) {
    const kind = dice.pick(kinds) as keyof typeof SIZES;
    const { w: wide, h: high } = SIZES[kind];
    const left = plot.x1 - x;
    let w = Math.min(left, dice.between(wide[0], wide[1]));
    if (left - w < 8) w = left;
    const tall = dice.next();
    out.push({
      kind,
      x: x + w / 2,
      z: (plot.z0 + plot.z1) / 2,
      w: w - 1.6,
      d: d - 1.6,
      h: high[0] + (high[1] - high[0]) * tall * tall,
    });
    x += w;
  }
  return out;
}

const COLUMNS: readonly Range[] = [
  [34, 59],
  [73, 125],
  [139, 191],
  [205, 257],
  [271, 336],
];

function half(up: 1 | -1, dice: Dice): Draft[] {
  const out: Draft[] = [];
  const put = (x: Range, z: Range, kinds: readonly LotKind[]) => {
    out.push(...filled({ x0: x[0], x1: x[1], z0: z[0], z1: z[1] }, kinds, dice));
  };
  COLUMNS.forEach((x, n) => {
    if (n === 4) {
      put(x, [44, 57], ["shop", "shop", "house"]);
      put(x, [57, 69], ["house"]);
    } else {
      put(
        x,
        [26, 47],
        n === 0
          ? ["high"]
          : n === 2
            ? ["office", "depart"]
            : ["pencil", "office", "pencil", "shop"],
      );
      put(x, [48, 59], n === 1 ? ["house", "shop"] : ["shop", "pencil"]);
      put(x, [59, 69], ["house", "shop"]);
    }
    if (n === 0) return;
    if (n % 2) {
      put(x, [88, 101], ["shop", "house", "pencil"]);
      put(x, [104, 117], ["flat"]);
      put(x, [120, 130], ["house"]);
    } else {
      put(x, [88, 98], ["house"]);
      put(x, [99, 109], ["house", "house", "shop"]);
      put(x, [112, 130], ["office", "flat", "shop"]);
    }
    put(x, [147, 172], up > 0 && n === 1 ? ["office"] : ["depot"]);
  });
  return out;
}

function gasworks(): Draft[] {
  return [
    [-40, -104],
    [-13.4, -104],
    [13.4, -104],
    [40, -104],
    [-28, -140],
    [28, -140],
  ].map(([x, z]) => ({ kind: "gas" as const, x: x!, z: z!, w: 23, d: 23, h: 25 }));
}

function viaduct(): Draft[] {
  const out: Draft[] = [];
  for (const z of [-RAIL.z, RAIL.z])
    for (let n = -15; n < 15; n++)
      out.push({
        kind: "rail",
        x: (n + 0.5) * RAIL.span,
        z,
        w: RAIL.span,
        d: RAIL.wide,
        h: RAIL.high,
      });
  return out;
}

function weighed(draft: Draft, id: number): Lot {
  const bulk = draft.w * draft.d * draft.h;
  const mass = Math.round(
    draft.kind === "rail" ? 40 : draft.kind === "gas" ? 90 : Math.sqrt(bulk) * 3.7,
  );
  const firm = clamp(draft.h / 24, 0.68, 1.8);
  const hp = Math.round(draft.kind === "gas" ? 90 : draft.kind === "rail" ? 30 : mass * firm);
  return { id, ...draft, mass, hp };
}

function plan(): Lot[] {
  const dice = diceOf(20261225);
  const right = ([1, -1] as const).flatMap((up) =>
    half(up, dice).map((lot) => ({ ...lot, z: lot.z * up })),
  );
  const left = right.map((lot) => ({ ...lot, x: -lot.x }));
  return [...right, ...left, ...gasworks(), ...viaduct()].map(weighed);
}

export const LOTS: readonly Lot[] = plan();

const CELL = 24;
const WIDE = Math.ceil((EDGE.x * 2) / CELL);
const DEEP = Math.ceil((EDGE.z * 2) / CELL);

const cellOf = (at: number, edge: number, most: number) =>
  Math.min(most - 1, Math.max(0, Math.floor((at + edge) / CELL)));

const SQUARES: readonly (readonly Lot[])[] = (() => {
  const squares: Lot[][] = Array.from({ length: WIDE * DEEP }, () => []);
  for (const lot of LOTS)
    for (
      let i = cellOf(lot.x - lot.w / 2, EDGE.x, WIDE);
      i <= cellOf(lot.x + lot.w / 2, EDGE.x, WIDE);
      i++
    )
      for (
        let k = cellOf(lot.z - lot.d / 2, EDGE.z, DEEP);
        k <= cellOf(lot.z + lot.d / 2, EDGE.z, DEEP);
        k++
      )
        squares[k * WIDE + i]!.push(lot);
  return squares;
})();

export function lotsNear(x: number, z: number, far: number): Lot[] {
  const found = new Set<Lot>();
  for (let i = cellOf(x - far, EDGE.x, WIDE); i <= cellOf(x + far, EDGE.x, WIDE); i++)
    for (let k = cellOf(z - far, EDGE.z, DEEP); k <= cellOf(z + far, EDGE.z, DEEP); k++)
      for (const lot of SQUARES[k * WIDE + i]!) found.add(lot);
  return [...found];
}

export function nearestIn(lot: Lot, x: number, z: number): { x: number; z: number; far: number } {
  const nx = Math.min(lot.x + lot.w / 2, Math.max(lot.x - lot.w / 2, x));
  const nz = Math.min(lot.z + lot.d / 2, Math.max(lot.z - lot.d / 2, z));
  const dx = x - nx;
  const dz = z - nz;
  return { x: nx, z: nz, far: Math.sqrt(dx * dx + dz * dz) };
}

import { diceOf, lotsNear, nearestIn, STREETS } from "#/rules/index.ts";
import type { Dice } from "#/rules/index.ts";
import { CLOSED, SIDES, TURN } from "./layout.ts";
import type { Stand } from "./layout.ts";

export type CurbKind = "shelter" | "vend" | "letter" | "bus" | "gate" | "cone" | "halt" | "menu";

export interface Curb extends Stand {
  kind: CurbKind;
}

export interface Guide extends Stand {
  says: "tower" | "port" | "bypass" | "alert";
}

type Put = (kind: CurbKind, x: number, z: number, face?: number) => Curb;

const COLUMNS = STREETS.x.flatMap((x) => SIDES.map((half) => half * x));
const SAYS = ["port", "tower", "bypass"] as const;

export const guides = (): Guide[] =>
  [99, 165, 231].flatMap((x, n) =>
    SIDES.flatMap((half) =>
      SIDES.map((side) => ({
        x: half * x,
        z: side * 16.2,
        face: -side * TURN,
        says: n === 0 ? "alert" : SAYS[(n + (half > 0 ? 1 : 0) + (side > 0 ? 2 : 0)) % 3]!,
      })),
    ),
  );

export const patrols = (): Stand[] =>
  CLOSED.flatMap(([x, side], n) =>
    SIDES.map((half) => ({
      x: x + half * 2.35,
      z: side * (21.2 + (half > 0 ? 0.5 : 0)),
      face: (half > 0 ? 0 : Math.PI) + half * side * (0.34 + (n % 3) * 0.1),
    })),
  );

const GUARDED = [
  [80.5, 1],
  [-80.5, -1],
  [184, 1],
  [-184, -1],
] as const;

export const kobans = (): Stand[] =>
  GUARDED.map(([x, side]) => ({ x, z: side * 23.3, face: side > 0 ? Math.PI : 0 }));

const guarded = (x: number, side: number): boolean =>
  GUARDED.some(([at, on]) => on === side && Math.abs(at - x) < 5);

function closing(put: Put, dice: Dice): Curb[] {
  return CLOSED.flatMap(([x, side]) => [
    ...Array.from({ length: 6 }, (_, n) =>
      put(
        "gate",
        x - 3.7 + n * 1.48,
        side * (18.3 + dice.between(-0.12, 0.12)),
        dice.between(-0.1, 0.1),
      ),
    ),
    ...Array.from({ length: 4 }, (_, n) =>
      put(
        "cone",
        x - 3.4 + n * 2.2 + dice.between(-0.2, 0.2),
        side * (16.9 + dice.between(-0.2, 0.3)),
      ),
    ),
  ]);
}

const DUG = [
  [106, 1],
  [-146.5, 1],
  [181, -1],
  [-84, -1],
  [-231, -1],
  [246.5, 1],
] as const;

function digging(put: Put, dice: Dice): Curb[] {
  return DUG.flatMap(([x, side]) => {
    const z = side * 20.2;
    const loose = () => dice.between(-0.06, 0.06);
    return [
      ...SIDES.flatMap((edge) =>
        [-2.25, -0.75, 0.75, 2.25].map((by) =>
          put("gate", x + by, z + edge * 1.25, loose() + (edge > 0 ? 0 : Math.PI)),
        ),
      ),
      ...SIDES.map((end) => put("gate", x + end * 3.05, z, end * TURN + loose())),
      ...[0, 1, 2].map((n) => put("cone", x + 4.3 + n * 1.5, z - side * (0.9 - n * 0.7))),
    ];
  });
}

function wallFrom(x: number, z: number, [dx, dz]: readonly [number, number], reach: number) {
  for (let far = 0; far < reach; far += 0.2) {
    const [u, w] = [x + dx * far, z + dz * far];
    if (lotsNear(u, w, 0).some((lot) => nearestIn(lot, u, w).far === 0)) return far - 0.2;
  }
  return null;
}

const nearColumn = (x: number): number => Math.min(...COLUMNS.map((at) => Math.abs(at - x)));

function selling(put: Put, dice: Dice): Curb[] {
  const out: Curb[] = [];
  for (const side of SIDES)
    for (let x = -330; x < 330; x += dice.between(6, 17)) {
      if (nearColumn(x) < 9 || guarded(x, side)) continue;
      const wall = wallFrom(x, side * 22, [0, side], 8);
      if (wall === null) continue;
      const z = side * (22 + wall);
      const turned = side > 0 ? Math.PI : 0;
      if (dice.next() < 0.46) {
        out.push(put("menu", x, z - side * dice.between(0.9, 1.7), TURN + dice.between(-0.4, 0.4)));
        continue;
      }
      const pair = dice.next() < 0.5 ? [-0.54, 0.54] : [0];
      out.push(...pair.map((by) => put("vend", x + by, z - side * 0.42, turned)));
    }
  for (const column of COLUMNS)
    for (const edge of SIDES)
      for (const side of SIDES) {
        const z = side * dice.between(31, 62);
        const wall = wallFrom(column + edge * 6, z, [edge, 0], 6);
        if (wall !== null)
          out.push(put("vend", column + edge * (5.6 + wall), z, edge > 0 ? TURN : -TURN));
      }
  return out;
}

const standing = (put: Put): Curb[] => [
  ...[90, 156, 222].flatMap((x) =>
    SIDES.map((half) => put("bus", half * x, half * (x === 156 ? -16.4 : 16.4), TURN)),
  ),
  put("bus", 12, 44, TURN),
  put("bus", -8, -40, TURN),
  ...COLUMNS.flatMap((x, n) => {
    const side = n % 2 ? 1 : -1;
    return [
      put("letter", x + 13.1, side * 17.9, side > 0 ? 0 : Math.PI),
      put("shelter", x - 9.6, -side * 16.3, side > 0 ? 0 : Math.PI),
      ...SIDES.flatMap((cross) =>
        SIDES.map((heading) =>
          put(
            "halt",
            x + heading * 5.2,
            cross * STREETS.z[1] - heading * 7.8,
            heading > 0 ? Math.PI : 0,
          ),
        ),
      ),
    ];
  }),
];

export const curbs = (): Curb[] => {
  const dice = diceOf(4021);
  const put: Put = (kind, x, z, face = dice.between(0, 6.28)) => ({ kind, x, z, face });
  return [...closing(put, dice), ...digging(put, dice), ...selling(put, dice), ...standing(put)];
};

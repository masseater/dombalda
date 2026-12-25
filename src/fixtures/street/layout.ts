import { diceOf, POST_BODY, POSTS_AT, STREETS } from "#/rules/index.ts";
import type { Dice } from "#/rules/index.ts";

export interface Stand {
  x: number;
  z: number;
  face: number;
}

export const CAR_KINDS = ["kei", "sedan", "taxi", "van", "bus", "patrol", "koban"] as const;
export type CarKind = (typeof CAR_KINDS)[number];

export interface Parked extends Stand {
  kind: CarKind;
  color: number;
  blinks: boolean;
  lit: boolean;
  manned: boolean;
}

const LONG: Record<CarKind, number> = {
  kei: 3.4,
  sedan: 4.5,
  taxi: 4.4,
  van: 4.8,
  bus: 10.6,
  patrol: 4.5,
  koban: 5.8,
};
const COLORS: Record<CarKind, readonly number[]> = {
  kei: [0xe9e8e2, 0xcfd2cf, 0xd6c69a, 0x9fb8a6, 0xe9e8e2, 0x6b6e6d, 0xc9b49a, 0x5b4636],
  sedan: [0xe7e6e0, 0x1b1c1e, 0xb0b4b3, 0x5e6263, 0xe7e6e0, 0x1b1c1e, 0x3b463f, 0x54262a],
  taxi: [0xffffff],
  van: [0xebe9e1, 0xebe9e1, 0xd8d5c9, 0xb9bcb8],
  bus: [0xe8e1cc, 0xe8e1cc, 0xdfe2d8],
  patrol: [0xffffff],
  koban: [0xffffff],
};
export const SIDES = [1, -1] as const;
export const TURN = Math.PI / 2;
export const CLOSED = [
  [66, 1],
  [-66, -1],
  [198, -1],
  [-198, 1],
] as const;

interface Lane {
  from: number;
  to: number;
  busy: number;
  manned: number;
  kinds: readonly CarKind[];
  put: (along: number) => Stand;
}

const mixed: readonly CarKind[] = ["kei", "sedan", "kei", "van", "sedan", "kei", "taxi", "van"];
const main: readonly CarKind[] = ["sedan", "taxi", "sedan", "van", "kei", "taxi"];

function filled({ from, to, busy, manned, kinds, put }: Lane, dice: Dice): Parked[] {
  const out: Parked[] = [];
  let along = from + dice.between(0, 4);
  let open = dice.next() > busy;
  while (along < to - 4) {
    if (open) {
      along += dice.between(5, 16);
      open = false;
      continue;
    }
    const kind = dice.pick(kinds);
    const long = LONG[kind];
    if (along + long > to) break;
    const { x, z, face } = put(along + long / 2);
    out.push({
      kind,
      x: x + dice.between(-0.12, 0.12),
      z: z + dice.between(-0.12, 0.12),
      face: face + dice.between(-0.045, 0.045),
      color: dice.pick(COLORS[kind]),
      blinks: dice.next() < 0.16,
      lit: false,
      manned: dice.next() < manned,
    });
    along += long + dice.between(0.7, 2.2);
    open = dice.next() > 0.45 + busy * 0.5;
  }
  return out;
}

const AVENUE = { at: 14.85, runs: [38, 82, 148, 214] } as const;
const PARKED = 3.42;
const QUEUED = { at: 2.2, line: 24.8 } as const;
const BLOCKS = [
  [27, 68],
  [90, 128],
  [148, 170],
] as const;

export function parkedCars(): Parked[] {
  const dice = diceOf(3607);
  const out: Parked[] = [];
  for (const side of SIDES)
    for (const half of SIDES) {
      for (const from of AVENUE.runs)
        out.push(
          ...filled(
            {
              from,
              to: from + (from < 50 ? 13 : 34),
              busy: 0.5,
              manned: 0.62,
              kinds: main,
              put: (along) => ({
                x: half * along,
                z: side * AVENUE.at,
                face: side < 0 ? 0 : Math.PI,
              }),
            },
            dice,
          ),
        );
      for (const column of STREETS.x) {
        const x = half * column;
        const waiting = dice.next() < 0.62 ? queue(x, side, dice) : [];
        const beside = (one: Stand): boolean =>
          waiting.some((each) => Math.hypot((each.x - one.x) * 2.6, each.z - one.z) < 6);
        for (const edge of SIDES)
          for (const [from, to] of BLOCKS) {
            const put = (along: number): Stand => ({
              x: x + edge * PARKED,
              z: side * along,
              face: edge * TURN,
            });
            const row = filled({ from, to, busy: 0.34, manned: 0.4, kinds: mixed, put }, dice);
            out.push(...row.filter((one) => !beside(one)));
          }
        out.push(...waiting);
      }
      for (const [from, to] of [
        [76, 121],
        [142, 187],
        [208, 253],
        [275, 330],
      ] as const)
        out.push(
          ...filled(
            {
              from,
              to,
              busy: 0.3,
              manned: 0.4,
              kinds: mixed,
              put: (along) => ({
                x: half * along,
                z: side * (STREETS.z[1] - half * side * PARKED),
                face: half < 0 ? 0 : Math.PI,
              }),
            },
            dice,
          ),
        );
    }
  return [...out, ...rank(dice), ...jammed()];
}

const SPARE = 40;

export function spareCars(): Parked[] {
  const dice = diceOf(1291);
  return Array.from({ length: SPARE }, () => {
    const kind = dice.pick(mixed);
    const color = dice.pick(COLORS[kind]);
    return { kind, color, x: 0, z: 0, face: 0, blinks: false, lit: true, manned: true };
  });
}

const JAMS = { line: 15, lanes: [9.8, 6.35], busy: 0.72, clear: 2.6 } as const;

function jammed(): Parked[] {
  const dice = diceOf(4409);
  return STREETS.x.flatMap((column) =>
    SIDES.flatMap((half) =>
      SIDES.flatMap((way) =>
        JAMS.lanes.flatMap((lane) => {
          if (dice.next() > JAMS.busy) return [];
          const x = half * column;
          let along = JAMS.line + dice.between(0, 0.8);
          return Array.from({ length: 1 + Math.floor(dice.next() * 4) }, () => {
            const kind = dice.pick(main);
            const long = LONG[kind];
            const spot = { x: x - way * (along + long / 2), z: -way * lane };
            along += long + dice.between(1.1, 3.4);
            return {
              ...spot,
              kind,
              face: (way > 0 ? 0 : Math.PI) + dice.between(-0.03, 0.03),
              color: dice.pick(COLORS[kind]),
              blinks: dice.next() < 0.12,
              lit: true,
              manned: true,
            };
          }).filter(
            (one) =>
              Math.abs(one.x) < STREETS.x.at(-1)! &&
              POSTS_AT.every(
                ({ x, z, post }) =>
                  Math.hypot(x - one.x, z - one.z) > POST_BODY[post].radius + JAMS.clear,
              ),
          );
        }),
      ),
    ),
  );
}

function queue(x: number, side: 1 | -1, dice: Dice): Parked[] {
  const face = side > 0 ? -TURN : TURN;
  const long = 1 + Math.floor(dice.next() * 3);
  let along = QUEUED.line;
  return Array.from({ length: long }, () => {
    const kind = dice.pick(mixed);
    along += LONG[kind] / 2;
    const own = {
      kind,
      x: x - side * QUEUED.at,
      z: side * along,
      face: face + dice.between(-0.05, 0.05),
      color: dice.pick(COLORS[kind]),
      blinks: dice.next() < 0.18,
      lit: true,
      manned: true,
    };
    along += LONG[kind] / 2 + dice.between(1, 2.4);
    return own;
  });
}

function rank(dice: Dice): Parked[] {
  const row = (kind: CarKind, count: number, put: (n: number) => Stand): Parked[] =>
    Array.from({ length: count }, (_, n) => ({
      ...put(n),
      kind,
      color: dice.pick(COLORS[kind]),
      blinks: n === 0,
      lit: dice.next() < 0.7,
      manned: false,
    }));
  return [
    ...row("taxi", 7, (n) => ({ x: 22 - n * 6.1, z: 23 + dice.between(-0.2, 0.2), face: 0 })),
    ...row("bus", 3, (n) => ({ x: 20 - n * 17, z: 34, face: 0.1 * (n - 1) })),
    ...row("bus", 2, (n) => ({ x: -16 + n * 22, z: -31, face: Math.PI + 0.08 })),
    ...row("taxi", 4, (n) => ({ x: -20 + n * 6.4, z: -22, face: Math.PI })),
  ];
}

export interface Light extends Stand {
  size: number;
}

const POSTS = { every: 22, last: 14, at: 16.4, small: 6.52 } as const;
const LAMPS_AT = [40, 64, 88, 112, 128, 160] as const;
const POLE_AT = 5.25;

export const avenueLights = (): Light[] =>
  Array.from({ length: POSTS.last - 1 }, (_, n) => n + 2)
    .filter((n) => n % 3 !== 0)
    .flatMap((n) =>
      SIDES.flatMap((half) =>
        SIDES.map((side) => ({
          x: half * n * POSTS.every,
          z: side * POSTS.at,
          face: side > 0 ? Math.PI : 0,
          size: 1,
        })),
      ),
    );

const polesOn = (column: number, half: number): 1 | -1 =>
  (STREETS.x.indexOf(column as (typeof STREETS.x)[number]) + (half > 0 ? 1 : 0)) % 2 ? 1 : -1;

const alongStreets = <T>(put: (x: number, z: number, poles: 1 | -1) => T): T[] =>
  STREETS.x.flatMap((column) =>
    SIDES.flatMap((half) =>
      SIDES.flatMap((side) =>
        LAMPS_AT.map((at) => put(half * column, side * at, polesOn(column, half))),
      ),
    ),
  );

export const streetLights = (): Light[] =>
  alongStreets((x, z, poles) => ({
    x: x - poles * POSTS.small,
    z,
    face: poles > 0 ? -TURN : TURN,
    size: 5.5 / 8.2,
  }));

export interface Pole extends Stand {
  next: boolean;
}

export const poles = (): Pole[] =>
  alongStreets((x, z, side) => ({
    x: x + side * POLE_AT,
    z,
    face: side > 0 ? TURN : -TURN,
    next: Math.abs(z) !== 64 && Math.abs(z) !== 160,
  }));

export interface Signal extends Stand {
  crossing: number;
  across: boolean;
}

const CORNER = { x: 7.6, z: 15.7 } as const;

export const signals = (): Signal[] =>
  STREETS.x
    .flatMap((column) => SIDES.map((half) => half * column))
    .flatMap((x, crossing) =>
      (
        [
          [1, -1, TURN, false],
          [-1, 1, -TURN, false],
          [-1, -1, 0, true],
          [1, 1, Math.PI, true],
        ] as const
      ).map(([sx, sz, face, across]) => ({
        x: x + sx * CORNER.x,
        z: sz * CORNER.z,
        face,
        crossing,
        across,
      })),
    );

export const trees = (): Stand[] => {
  const dice = diceOf(815);
  const near = (x: number): number =>
    Math.min(...STREETS.x.map((column) => Math.abs(Math.abs(x) - column)));
  const rows = Array.from({ length: 24 }, (_, n) => 38.5 + n * 11)
    .filter((x) => near(x) > 10.5 && x < 272)
    .flatMap((x) => SIDES.flatMap((half) => SIDES.map((side) => ({ x: half * x, side }))));
  return [
    ...rows
      .filter(
        ({ x }) =>
          Math.abs(Math.abs(x / POSTS.every) - Math.round(Math.abs(x / POSTS.every))) > 0.2,
      )
      .map(({ x, side }) => ({ x, z: side * 16.6, face: dice.between(0, 6.28) })),
    ...[-26, -13, 13, 26].flatMap((x) =>
      SIDES.map((side) => ({ x, z: side * 48, face: dice.between(0, 6.28) })),
    ),
  ];
};

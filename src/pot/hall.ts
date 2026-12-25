import { mix, positionWorld, select } from "three/tsl";
import { Mesh } from "three/webgpu";
import { TAU } from "#/math.ts";
import { f1, f3, paintOf } from "#/gloss/index.ts";
import { ball, block, geometryOf, joined, lathe, placed, plain, strand } from "#/mold/index.ts";
import type { Cast, Point } from "#/mold/index.ts";
import { slate, strip, wayOut } from "./cards.ts";
import type { Card } from "./cards.ts";
import { bright, checked, dull, hue, murky, seam, walls } from "./murk.ts";
import type { Glow } from "./murk.ts";

const FLOOR = -80;
const CEILING = 175;
const BACK = -470;
const SIDE = 480;
const HATCH = { left: -336, right: -156, low: 0, high: 60 };

const GLOWS: readonly Glow[] = [
  { at: [0, 46, -70], paint: paintOf(0xfff3d8), reach: 640, lamp: true },
  { at: [-440, 70, 30], paint: paintOf(0x9c9676), reach: 210 },
  { at: [-246, 40, -430], paint: paintOf(0xffe7b0), reach: 250 },
  { at: [326, 0, -400], paint: paintOf(0xdff0d8), reach: 190 },
];

function shell(): Mesh {
  const high = CEILING - FLOOR;
  const deep = 128 - BACK;
  const { x, y, z } = positionWorld;
  const tiles = mix(hue(0x8a7350), hue(0x5e4c36), checked(f1(x), f1(z), 34));
  const across = f1(x.add(z));
  const joint = seam(across, 13, 0.5).max(seam(f1(y), 13, 0.5));
  const low = mix(hue(0x9fae97), hue(0x4e5a4c), joint);
  const high2 = mix(hue(0xbfa67c), hue(0x6b4a30), seam(f1(y.add(12)), 400, 3));
  const wall = select(y.lessThan(-12), low, high2);
  const paint = f3(
    select(
      y.lessThan(FLOOR + 0.5),
      tiles,
      select(y.greaterThan(CEILING - 0.5), hue(0x7d6c52), wall),
    ),
  );
  const { shape, material } = walls(
    [
      { from: [-SIDE, FLOOR, 128], right: [SIDE * 2, 0, 0], up: [0, 0, -deep] },
      { from: [-SIDE, CEILING, BACK], right: [SIDE * 2, 0, 0], up: [0, 0, deep] },
      { from: [-SIDE, FLOOR, BACK], right: [HATCH.left + SIDE, 0, 0], up: [0, high, 0] },
      { from: [HATCH.right, FLOOR, BACK], right: [SIDE - HATCH.right, 0, 0], up: [0, high, 0] },
      {
        from: [HATCH.left, FLOOR, BACK],
        right: [HATCH.right - HATCH.left, 0, 0],
        up: [0, HATCH.low - FLOOR, 0],
      },
      {
        from: [HATCH.left, HATCH.high, BACK],
        right: [HATCH.right - HATCH.left, 0, 0],
        up: [0, CEILING - HATCH.high, 0],
      },
      { from: [-SIDE, FLOOR, 128], right: [0, 0, -deep], up: [0, high, 0] },
      { from: [SIDE, FLOOR, BACK], right: [0, 0, deep], up: [0, high, 0] },
    ],
    GLOWS,
    paint,
  );
  return new Mesh(shape, material);
}

function stool(): Cast {
  const steel = dull(0xd9dcd6);
  const legs = Array.from({ length: 4 }, (_, at) => {
    const turn = (at / 4) * TAU + 0.4;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    return strand(
      [
        [c * 7.4, 5, s * 7.4],
        [c * 8.6, 24, s * 8.6],
        [c * 10.4, 42, s * 10.4],
      ],
      () => 0.85,
      steel,
      6,
      4,
    );
  });
  const ring = strand(
    Array.from({ length: 17 }, (_, at): Point => {
      const turn = (at / 16) * TAU;
      return [Math.cos(turn) * 8.7, 26, Math.sin(turn) * 8.7];
    }),
    () => 0.7,
    steel,
    6,
    24,
  );
  return joined([
    lathe(
      [
        [0, 0],
        [10, 0],
        [11.6, 1.6],
        [11.2, 4.4],
        [9, 5.4],
        [0, 5.4],
      ],
      (_, v) => plain(v > 0.62 ? 0x8d8a7e : 0xb8301c, 0.6),
      24,
      2,
    ),
    ...legs,
    ring,
  ]);
}

function table(seats: number): Cast {
  const wood = dull(0xa8713c);
  const steel = dull(0x9da09a);
  const stand = stool();
  return joined([
    placed(block([62, 2.4, 30], 1.2, wood, 3), { at: [0, -16, 0] }),
    ...[-50, 50].flatMap((x) =>
      [-20, 20].map((z) => placed(block([2, 31, 2], 0.8, steel, 2), { at: [x, -49, z] })),
    ),
    ...Array.from({ length: seats }, (_, at) =>
      placed(stand, {
        at: [(at % 3) * 38 - 38, -13.6, at < 3 ? -13 : 14],
        turn: [0, at * 1.3, 0],
      }),
    ),
  ]);
}

function hatch(): Cast {
  const { left, right, low, high } = HATCH;
  const middle = (left + right) / 2;
  const half = (right - left) / 2;
  const back = BACK - 62;
  const wood = dull(0x8a5a30);
  const black = dull(0x33281e);
  const tiles = Array.from({ length: 14 * 5 }, (_, at) =>
    placed(
      block([6.1, 5.6, 0.4], 0.3, () => bright(at % 7 === 3 ? 0xd9d2b2 : 0xe6dfc2), 1),
      { at: [left + 6.4 + (at % 14) * 12.8, low + 6 + Math.floor(at / 14) * 12, back] },
    ),
  );
  const hung = [-58, -42, -24, 4, 22].map((x, at) =>
    joined([
      placed(block([0.7, 11, 0.7], 0.3, black, 2), { at: [middle + x, high - 15, back + 22] }),
      placed(
        lathe(
          [
            [0, 0],
            [at % 2 ? 7.4 : 4.6, 1.6],
            [at % 2 ? 7.8 : 5, 3.2],
            [0, 3.4],
          ],
          black,
          20,
          2,
        ),
        { at: [middle + x, high - 27, back + 22], turn: [Math.PI / 2, 0, 0] },
      ),
    ]),
  );
  const bowls = [46, 62].flatMap((x, row) =>
    Array.from({ length: 5 - row }, (_, at) =>
      placed(
        lathe(
          [
            [3.4, 0],
            [7, 3.4],
            [7.2, 4],
            [0, 4],
          ],
          dull(0xe8dfc8),
          20,
          2,
        ),
        { at: [middle + x, low + 3 + at * 2.4, BACK + 2] },
      ),
    ),
  );
  return joined([
    ...tiles,
    placed(block([half, 1.4, 30], 0.6, dull(0x6d6a60), 2), {
      at: [middle, low + 3, back + 22],
    }),
    placed(block([half + 6, 2.2, 14], 1, wood, 3), { at: [middle, low - 1, BACK + 4] }),
    placed(block([half + 6, 3, 3], 1, wood, 2), { at: [middle, high + 2, BACK + 1] }),
    ...[left - 3, right + 3].map((x) =>
      placed(block([3, (high - low) / 2 + 4, 3], 1, wood, 2), {
        at: [x, (high + low) / 2, BACK + 1],
      }),
    ),
    ...hung,
    placed(
      lathe(
        [
          [0, 24],
          [13, 24],
          [15, 21],
          [15, 0],
          [0, 0],
        ],
        black,
        28,
        2,
      ),
      { at: [middle - 40, low + 4, back + 22] },
    ),
    ...bowls,
  ]);
}

function fridge(): Cast {
  const x = 330;
  const front = BACK + 44;
  const body = dull(0x3e5a48);
  const shelves = [0, 1, 2, 3].flatMap((row) => {
    const y = -58 + row * 27;
    return [
      placed(
        block([29, 0.9, 3], 0.3, () => bright(0x8d9488), 1),
        { at: [x, y - 1, front] },
      ),
      ...Array.from({ length: 6 }, (_, at) =>
        placed(
          lathe(
            [
              [0, 0],
              [3.6, 0],
              [3.6, 11],
              [1.4, 16],
              [1.3, 20],
              [0, 20.2],
            ],
            (_u, v) =>
              bright(
                v > 0.8
                  ? 0xcaa03c
                  : (at + row) % 3 === 0
                    ? 0x2f6b3f
                    : row === 3
                      ? 0xb8762c
                      : 0x5b2c12,
              ),
            12,
            2,
          ),
          { at: [x - 24.5 + at * 9.8, y, front] },
        ),
      ),
    ];
  });
  return joined([
    placed(
      block([32, 58, 0.8], 0.4, () => bright(0xdfe6d2), 1),
      { at: [x, -12, front - 6] },
    ),
    ...shelves,
    ...[-34, 34].map((side) =>
      placed(block([3.6, 66, 20], 1, body, 2), { at: [x + side, -14, front - 16] }),
    ),
    placed(block([37.6, 9, 20], 1, body, 2), { at: [x, 54, front - 16] }),
    placed(block([37.6, 6, 20], 1, body, 2), { at: [x, -74, front - 16] }),
    placed(block([1, 16, 1.4], 0.4, dull(0xd9dcd6), 1), { at: [x + 29, -12, front + 4] }),
  ]);
}

function clock(): Cast {
  const hand = (turn: number, long: number, thick: number) =>
    placed(block([thick, long / 2, 0.5], 0.3, dull(0x1c1f1a), 1), {
      at: [Math.sin(turn) * long * 0.42, Math.cos(turn) * long * 0.42, 1.6],
      turn: [0, 0, -turn],
    });
  const face = placed(
    lathe(
      [
        [0, 1],
        [15, 1],
        [15.4, 2.4],
        [17.4, 2.2],
        [17.8, -2],
        [0, -2],
      ],
      (_, v) => plain(v < 0.32 ? 0xf6eeda : 0x5a3a20, 0.4),
      40,
      3,
    ),
    { turn: [Math.PI / 2, 0, 0] },
  );
  const marks = Array.from({ length: 12 }, (_, at) => {
    const turn = (at / 12) * TAU;
    return placed(block([at % 3 ? 0.5 : 0.9, at % 3 ? 1 : 1.7, 0.4], 0.2, dull(0x1c1f1a), 1), {
      at: [Math.sin(turn) * 12.4, Math.cos(turn) * 12.4, 1.3],
      turn: [0, 0, -turn],
    });
  });
  return joined([
    face,
    ...marks,
    hand(TAU * (11 / 12 + 38 / 720), 8.6, 0.85),
    hand(TAU * (38 / 60), 12.4, 0.6),
    placed(ball(1.1, dull(0x1c1f1a), 10), { at: [0, 0, 1.8] }),
  ]);
}

function cat(): Cast {
  const white = () => plain(0xf6efe0, 0.6);
  const red = () => plain(0xb8301c, 0.6);
  const dark = () => plain(0x1c1f1a, 0.6);
  return joined([
    placed(ball(8, white, 18), { at: [0, 8, 0], size: [1, 1.1, 0.9] }),
    placed(ball(6.4, white, 18), { at: [0, 21, 0], size: [1.08, 0.92, 0.94] }),
    placed(
      lathe(
        [
          [6, 0],
          [6.4, 0.8],
          [6, 1.6],
        ],
        red,
        20,
        2,
      ),
      { at: [0, 14.8, 0] },
    ),
    ...[-4, 4].map((x) =>
      placed(
        lathe(
          [
            [2.2, 0],
            [1.3, 2.6],
            [0, 4.2],
          ],
          white,
          12,
          2,
        ),
        { at: [x, 25, 0], turn: [0, 0, -x * 0.07] },
      ),
    ),
    strand(
      [
        [-6, 11, 3],
        [-9, 17, 4],
        [-9, 25, 3.4],
      ],
      (v) => 1.9 + v * 0.7,
      white,
      10,
      10,
    ),
    ...[-2.4, 2.4].map((x) => placed(ball(0.7, dark, 8), { at: [x, 21.6, 5.8] })),
    placed(
      ball(1.7, () => plain(0xd9a93a, 0.6), 10),
      { at: [0, 13.6, 6.2] },
    ),
    placed(
      lathe(
        [
          [0, 0.4],
          [3.4, 0.4],
          [3.6, 0],
          [0, -0.4],
        ],
        () => plain(0xd9a93a, 0.6),
        20,
        1,
      ),
      { at: [4.6, 8.4, 6.4], turn: [1.4, 0, 0], size: [1, 1, 1.5] },
    ),
  ]);
}

function phone(): Cast {
  const pink = dull(0xd98a94);
  return joined([
    placed(block([11, 9, 9], 2.4, pink, 4), { at: [0, 9, 0] }),
    placed(
      lathe(
        [
          [0, 1],
          [5.6, 1],
          [6, 0],
          [0, 0],
        ],
        (u, v) =>
          plain(v > 0.3 && v < 0.6 && Math.sin(u * TAU * 10) > 0 ? 0x4a2a2e : 0xf6efe0, 0.5),
        40,
        3,
      ),
      { at: [0, 9.6, 8.8], turn: [Math.PI / 2, 0, 0] },
    ),
    strand(
      [
        [-12.5, 19, 0],
        [-9, 22, 0],
        [0, 23, 0],
        [9, 22, 0],
        [12.5, 19, 0],
      ],
      (v) => 1.5 + Math.abs(v - 0.5) ** 2 * 6,
      pink,
      10,
      18,
    ),
  ]);
}

function flanks(): Cast {
  const wood = dull(0x6d4526);
  const bars = (count: number, each: (share: number) => Cast) =>
    Array.from({ length: count }, (_, at) => each(at / (count - 1)));
  const lattice = joined([
    placed(
      block([0.6, 45, 100], 0.3, () => bright(0x4d4b38), 1),
      { at: [-SIDE + 1, 51, 0] },
    ),
    ...bars(9, (share) =>
      placed(block([1.6, 46, 1.2], 0.4, wood, 1), { at: [-SIDE + 2.4, 51, share * 200 - 100] }),
    ),
    ...bars(5, (share) =>
      placed(block([1.6, 1.2, 101], 0.4, wood, 1), { at: [-SIDE + 2.4, 5 + share * 92, 0] }),
    ),
  ]);
  const chest = (side: 1 | -1) =>
    placed(block([19, 34, 62], 1.4, wood, 2), { at: [side * (SIDE - 20), -46, 4] });
  return joined([
    lattice,
    chest(1),
    chest(-1),
    placed(cat(), { at: [24 - SIDE, -12, -26], turn: [0, Math.PI / 2 - 0.3, 0] }),
    placed(phone(), { at: [SIDE - 24, -12, 30], turn: [0, -Math.PI / 2 - 0.2, 0] }),
  ]);
}

export function hall(): Mesh[] {
  const tables: readonly (readonly [number, number, number, number])[] = [
    [-300, -236, 0.06, 6],
    [-128, -214, -0.04, 5],
    [56, -226, 0.03, 6],
    [232, -212, -0.07, 4],
    [404, -240, 0.04, 6],
    [-214, -346, 0.02, 6],
    [-26, -358, -0.05, 4],
    [150, -344, 0.05, 6],
  ];
  const still = joined([
    ...tables.map(([x, z, turn, seats]) =>
      placed(table(seats), { at: [x, 0, z], turn: [0, turn, 0] }),
    ),
    hatch(),
    fridge(),
    flanks(),
    placed(clock(), { at: [-408, 62, BACK + 3] }),
    placed(block([2, 1.2, 1.2], 0.3, dull(0x3a2a1c), 1), {
      at: [0, 139, BACK + 3],
      size: [160, 1, 1],
    }),
  ]);
  const material = murky(GLOWS);
  return [shell(), new Mesh(geometryOf(still), material)];
}

const DISHES = [
  ["親子丼", "六五〇円"],
  ["焼魚定食", "八〇〇円"],
  ["肉豆腐", "四五〇円"],
  ["瓶ビール", "六〇〇円"],
  ["冷奴", "二〇〇円"],
  ["鍋焼うどん", "七八〇円"],
  ["もつ煮", "四〇〇円"],
  ["カレー", "六〇〇円"],
  ["玉子焼", "三五〇円"],
  ["生姜焼", "八五〇円"],
  ["熱燗", "四五〇円"],
  ["さば味噌", "七五〇円"],
] as const;

export const MENU_WORDS = DISHES.flat().join("");

export function menu(): Card[] {
  const prints = DISHES.map(([name, price]) => strip(name, price));
  const strips = Array.from({ length: 19 }, (_, at): Card => ({
    print: prints[(at * 5) % prints.length]!,
    at: [(at - 9) * 33, 101 + Math.sin(at * 2.3) * 1.4, BACK + 4],
    turn: Math.sin(at * 1.7) * 0.05,
    wide: 24.6,
    high: 73.8,
    light: 0.42 - Math.abs(at - 9) * 0.014,
  }));
  const sides = Array.from({ length: 12 }, (_, at): Card => {
    const left = at < 6;
    return {
      print: prints[(at * 7 + 3) % prints.length]!,
      at: [left ? 4 - SIDE : SIDE - 4, 101, (at % 6) * 46 - 420],
      turn: left ? Math.PI / 2 : -Math.PI / 2,
      wide: 24.6,
      high: 73.8,
      light: 0.17 + (at % 6) * 0.022,
    };
  });
  return [
    ...strips,
    ...sides,
    { print: wayOut, at: [398, 96, BACK + 6], wide: 52, high: 26, light: 0.92, dusk: 0.92 },
    { print: slate, at: [SIDE - 4, 48, -28], turn: -Math.PI / 2, wide: 64, high: 80, light: 0.3 },
  ];
}

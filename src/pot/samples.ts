import { Mesh } from "three/webgpu";
import { clamp, mix } from "#/math.ts";
import { coated, mixPaint, paintOf } from "#/gloss/index.ts";
import {
  ball,
  block,
  geometryOf,
  joined,
  kneaded,
  lathe,
  mottle,
  painted,
  placed,
  plain,
  sheet,
  strand,
} from "#/mold/index.ts";
import type { Cast, Point } from "#/mold/index.ts";
import { tag } from "./cards.ts";
import type { Card } from "./cards.ts";

const PLATE = 0xf7f1e2;
const STEEL = 0xc9ccc8;
const SCALE = 1.6;

function dish(radius: number, rim = 0x9c2a1c): Cast {
  return lathe(
    [
      [0, 0.5],
      [radius * 0.62, 0.5],
      [radius * 0.76, 0.9],
      [radius, 2.1],
      [radius * 1.02, 1.9],
      [radius * 0.74, 0],
      [0, 0],
    ],
    (_, v) => plain(v > 0.44 && v < 0.5 ? rim : PLATE, 1.5),
    48,
    5,
  );
}

function leek(size: number): Cast {
  return lathe(
    [
      [0.4 * size, 0],
      [0.4 * size, 0.55 * size],
      [size, 0.55 * size],
      [size, 0],
    ],
    (_, v) => plain(v < 0.4 ? 0xd9e6a2 : 0x58a03a, 1.3),
    14,
    1,
  );
}

function napolitan(): Cast {
  const noodle = (at: number) => plain(at % 3 ? 0xe06a24 : 0xf08a3a, 1.5);
  const strands = Array.from({ length: 42 }, (_, at) => {
    const turn = at * 2.4;
    const far = 1.6 + (at % 7) * 0.72;
    const high = 3.4 - far * 0.32;
    return strand(
      [0, 1, 2, 3, 4].map((step): Point => {
        const a = turn + step * 0.62;
        const r = far + Math.sin(step * 2.1 + at) * 0.7;
        return [Math.cos(a) * r, high + Math.sin(step * 1.7 + at) * 0.7, Math.sin(a) * r];
      }),
      () => 0.36,
      () => noodle(at),
      6,
      16,
    );
  });
  const lifted = Array.from({ length: 11 }, (_, at) => {
    const x = Math.sin(at * 1.9) * 0.9;
    const z = Math.cos(at * 2.7) * 0.8;
    return strand(
      [
        [x * 2.2, 2.6, z * 2.2],
        [x * 1.1, 7, z * 1.1],
        [x * 1.3, 11.4, z],
        [x * 0.5, 12.6, z * 0.6],
      ],
      () => 0.34,
      () => noodle(at),
      6,
      16,
    );
  });
  const steel = () => plain(STEEL, 2);
  const fork = joined([
    ...[-0.75, -0.25, 0.25, 0.75].map((z) =>
      strand(
        [
          [-1.6, 11.7, z],
          [0.2, 12.3, z],
          [2.4, 12.4, z * 0.9],
        ],
        () => 0.17,
        steel,
        6,
        8,
      ),
    ),
    strand(
      [
        [2.2, 12.4, 0],
        [4.4, 12.9, 0],
        [9.6, 15.6, 0],
        [13.6, 17.2, 0],
      ],
      (v) => 0.5 + v * 0.34,
      steel,
      10,
      20,
    ),
  ]);
  const bits = Array.from({ length: 9 }, (_, at) => {
    const turn = at * 2.2;
    const far = 1.8 + (at % 4) * 1.1;
    return placed(
      lathe(
        [
          [0.3, 0],
          [0.3, 0.4],
          [0.95, 0.42],
          [1, 0],
        ],
        () => plain(at % 2 ? 0x3f8a34 : 0xd9563c, 1.4),
        16,
        2,
      ),
      { at: [Math.cos(turn) * far, 3.6 - far * 0.2, Math.sin(turn) * far], turn: [0.4, at, 0.3] },
    );
  });
  return joined([dish(10), ...strands, ...lifted, fork, ...bits]);
}

function melon(): Cast {
  const glass = lathe(
    [
      [0, 0],
      [3.4, 0],
      [3.2, 0.5],
      [0.8, 1.2],
      [0.8, 2.6],
      [3, 4],
      [3.7, 8],
      [4.1, 11.5],
      [3.8, 11.6],
      [3.4, 10.8],
      [0, 10.8],
    ],
    (_, v) => {
      const paint = mixPaint(paintOf(0x1f8f4a), paintOf(0x7fd07a), clamp((v - 0.45) * 2, 0, 1));
      return v < 0.4 ? plain(0xe4efe2, 2) : painted(paint, v > 0.86 ? 1.4 : 2.2);
    },
    40,
    4,
  );
  const ice = placed(
    kneaded(
      ball(3, () => plain(0xfdf3dc, 0.9), 26),
      ([x, y, z], [nx, ny, nz]) => {
        const lump = (mottle(x * 1.4, y * 1.4, z * 1.4) - 0.5) * 0.7;
        return [x + nx * lump, y * 0.86 + ny * lump, z + nz * lump];
      },
    ),
    { at: [0, 12.1, 0] },
  );
  const cherry = joined([
    placed(
      ball(1, () => plain(0xc4161c, 2.2), 16),
      { at: [1.2, 15.2, 0.6] },
    ),
    strand(
      [
        [1.2, 16, 0.6],
        [1.6, 17.4, 0.5],
        [2.8, 18.6, 0.2],
      ],
      () => 0.13,
      () => plain(0x5a7a2a, 1),
      6,
      10,
    ),
  ]);
  return joined([glass, ice, cherry]);
}

function omelet(): Cast {
  const egg = kneaded(
    ball(1, (_, v) => plain(v > 0.2 ? 0xf6c53a : 0xe9a92c, 1.3), 40),
    ([x, y, z]) => [x * 8 * (1 - Math.abs(x) ** 3 * 0.1), y * 3.6 + 3, z * 4.6],
  );
  const sauce = strand(
    [
      [-5, 5.8, -1.6],
      [-2.6, 6.8, 1.4],
      [0, 7, -1.4],
      [2.6, 6.8, 1.4],
      [5, 5.8, -1.2],
    ],
    () => 0.7,
    () => plain(0xc8200f, 2),
    10,
    40,
  );
  const parsley = Array.from({ length: 8 }, (_, at) =>
    placed(
      ball(0.8, () => plain(0x3f7d2c, 0.7), 8),
      { at: [8.4 + Math.cos(at * 2.4) * 0.9, 1.7 + (at % 3) * 0.5, Math.sin(at * 2.4) * 0.9 - 3] },
    ),
  );
  return joined([dish(11.5, 0x2f6b3a), egg, sauce, ...parsley]);
}

function pudding(): Cast {
  return joined([
    lathe(
      [
        [0, 0],
        [4, 0],
        [3.6, 0.5],
        [0.9, 1.1],
        [0.9, 3],
        [5.4, 4],
        [6.2, 4.8],
        [5.6, 4.7],
        [0, 4.2],
      ],
      () => plain(STEEL, 2),
      40,
      4,
    ),
    lathe(
      [
        [4.2, 4.3],
        [4, 5],
        [3.2, 8.6],
        [2.8, 9],
        [0, 9.1],
      ],
      (_, v) => plain(v > 0.62 ? 0x5e2708 : 0xf2c65a, 1.9),
      40,
      5,
    ),
    placed(
      lathe(
        [
          [1.6, 0],
          [1.5, 0.7],
          [0.7, 1.7],
          [0, 2.3],
        ],
        () => plain(0xfffaf0, 0.9),
        36,
        4,
        (angle) => 1 + Math.cos(angle * 7) * 0.12,
      ),
      { at: [0, 9, 0] },
    ),
    placed(
      ball(0.95, () => plain(0xc4161c, 2.2), 16),
      { at: [0, 11.8, 0] },
    ),
  ]);
}

function slab(radius: number, high: number, coat: (u: number, v: number) => number): Cast {
  return lathe(
    [
      [0, high],
      [radius * 0.94, high],
      [radius, high * 0.5],
      [radius * 0.94, 0],
      [0, 0],
    ],
    (u, v) => plain(coat(u, v), 1.6),
    40,
    6,
  );
}

function ramen(): Cast {
  const bowl = lathe(
    [
      [0, 6.4],
      [9.2, 6.4],
      [10, 7.6],
      [10.6, 7.6],
      [9.4, 4.4],
      [6, 1.6],
      [3.6, 1],
      [3.6, 0],
      [0, 0],
    ],
    (_, v) =>
      v < 0.13 ? plain(0x8a4a1c, 2.2) : plain(v < 0.4 || v > 0.52 ? 0xf6efdf : 0xc4281c, 1.8),
    56,
    6,
  );
  const noodle = (at: number) => plain(at % 3 ? 0xf0cf7a : 0xe2b95a, 1.3);
  const nest = Array.from({ length: 26 }, (_, at) => {
    const far = 1 + (at % 8) * 0.9;
    const turn = at * 2.4;
    return strand(
      [0, 1, 2, 3].map((step): Point => {
        const a = turn + step * 0.55;
        const r = far + Math.sin(step * 1.8 + at) * 0.5;
        return [Math.cos(a) * r, 6.5 + Math.sin(step * 2 + at) * 0.28, Math.sin(a) * r];
      }),
      () => 0.27,
      () => noodle(at),
      6,
      12,
    );
  });
  const hung = Array.from({ length: 15 }, (_, at) => {
    const x = ((at % 5) - 2) * 0.62;
    const z = (Math.floor(at / 5) - 1) * 0.5;
    const over = 17.6 - Math.abs(z) * 0.4;
    return strand(
      [
        [x * 1.6 - 1.4, 6.4, z * 1.8 + 1.2],
        [x * 1.05, 11.5, z + 0.6],
        [x, over - 0.4, z + 0.5],
        [x, over, z * 0.4],
        [x, over - 0.8, z - 0.7],
        [x * 1.02, 13.4, z - 0.9],
      ],
      () => 0.25,
      () => noodle(at),
      6,
      22,
    );
  });
  const sticks = [-0.55, 0.55].map((z) =>
    strand(
      [
        [-2.6, 16.6, z],
        [4, 17.3, z * 1.1],
        [15, 21.5, z * 1.9],
      ],
      (v) => 0.3 + v * 0.2,
      () => plain(0x9c2418, 1.9),
      8,
      14,
    ),
  );
  const pork = [0.4, 1.35].map((turn, at) =>
    placed(
      slab(2.7, 0.45, (u, v) => {
        if (mottle(u * 6, v * 5, at) > 0.6) return 0xf2dcc0;
        return v > 0.2 && v < 0.6 ? 0x6a3516 : 0xb47a52;
      }),
      { at: [Math.cos(turn) * 6, 7, -Math.sin(turn) * 6], turn: [0.24, 0, 0.12] },
    ),
  );
  const egg = placed(
    lathe(
      [
        [0, 0.75],
        [0.95, 0.72],
        [1, 0.5],
        [1.75, 0.5],
        [1.8, 0.2],
        [1, -0.8],
        [0, -1],
      ],
      (_, v) => plain(v < 0.26 ? 0xf0931c : 0xfdf8ea, 1.8),
      26,
      4,
    ),
    { at: [-5.6, 7, 2.6], turn: [0.12, 0, -0.2] },
  );
  const swirl = placed(
    slab(2, 0.4, (u, v) =>
      v < 0.25 && Math.abs(Math.sin(u * Math.PI + v * 24)) < 0.42 ? 0xe05a86 : 0xfdf8ee,
    ),
    { at: [3.4, 7.1, 5], turn: [0.2, 0, -0.1] },
  );
  const seaweed = [0, 1].map((at) =>
    placed(
      sheet(
        0.12,
        (u, v) => [(u - 0.5) * 5, v * 6.4, Math.sin(u * 3 + at) * 0.24],
        () => plain(0x16201a, 0.9),
        8,
        8,
      ),
      { at: [-3.4 - at * 1.4, 5.8, -7 + at * 0.5], turn: [-0.24, 0.42, 0] },
    ),
  );
  const rings = Array.from({ length: 12 }, (_, at) =>
    placed(leek(0.62), {
      at: [Math.cos(at * 2.4) * (1 + (at % 4) * 0.7) - 0.4, 7.1, Math.sin(at * 2.4) * 2 + 4],
      turn: [Math.sin(at) * 0.5, at, 0.2],
    }),
  );
  return joined([bowl, ...nest, ...hung, ...sticks, ...pork, egg, swirl, ...seaweed, ...rings]);
}

function curry(): Cast {
  const rice = kneaded(
    ball(1, () => plain(0xfdf9ee, 1.1), 44),
    ([x, y, z]) => {
      const grain = (mottle(x * 13, y * 13, z * 13) - 0.5) * 0.22;
      return [x * (5.2 + grain) - 3.4, Math.max(0, y) * (3.4 + grain) + 0.9, z * (6.4 + grain)];
    },
  );
  const sauce = kneaded(
    ball(1, () => plain(0x7a3c10, 2.3), 44),
    ([x, y, z]) => {
      const edge = 1 + (mottle(x * 2.4 + 9, z * 2.4) - 0.5) * 0.36;
      return [x * 6.4 * edge + 2.6, Math.max(0, y) * 1.7 + 0.8, z * 7 * edge];
    },
  );
  const chunks = Array.from({ length: 7 }, (_, at) => {
    const turn = at * 2.4;
    const far = 1.4 + (at % 3) * 1.6;
    return placed(
      block([1.05, 0.8, 0.9], 0.42, () => plain(at % 2 ? 0xe6bf62 : 0xe2641c, 1.9), 5),
      { at: [Math.cos(turn) * far + 3.8, 2.4, Math.sin(turn) * far], turn: [0.2, at * 1.7, 0.3] },
    );
  });
  const pickles = Array.from({ length: 16 }, (_, at) =>
    placed(
      block([0.42, 0.2, 0.42], 0.1, () => plain(at % 3 ? 0xb81c18 : 0xd8432a, 1.6), 2),
      {
        at: [Math.cos(at * 2.4) * 1.3 - 6, 2.4 + (at % 4) * 0.25, Math.sin(at * 2.4) * 1.3 + 5.4],
        turn: [at, at * 2, at * 0.7],
      },
    ),
  );
  return joined([dish(11, 0x2c4a3a), rice, sauce, ...chunks, ...pickles]);
}

function beer(): Cast {
  const bottle = lathe(
    [
      [0, 0],
      [3.4, 0],
      [3.6, 0.6],
      [3.6, 12.5],
      [2.9, 15.2],
      [1.35, 18],
      [1.2, 22.6],
      [1.4, 22.8],
      [1.4, 23.8],
      [0, 24],
    ],
    (u, _, [, y]) => {
      if (y > 21) return plain(0xd9a93a, 2);
      if (y < 4 || y > 10.4) return plain(0x4a1f0a, 2.5);
      const front = Math.abs(((u + 0.25) % 1) - 0.5) * 22;
      const sun = Math.hypot(front, y - 7.2) < 1.9;
      return plain(y < 4.5 || y > 9.9 ? 0xc79a3a : sun ? 0xb8301c : 0xfaf3df, 1.2);
    },
    56,
    12,
  );
  const mug = placed(
    lathe(
      [
        [0, 0],
        [2.3, 0],
        [2.5, 0.7],
        [2.9, 6.6],
        [3.1, 7.4],
        [2.9, 9.2],
        [1.6, 9.9],
        [0, 10],
      ],
      (_, __, [, y]) =>
        y < 0.6 ? plain(0xe9f0e6, 2) : y < 6.9 ? plain(0xe9a41c, 2.4) : plain(0xfffaf0, 0.8),
      36,
      5,
    ),
    { at: [7.6, 0, 3.6] },
  );
  return joined([bottle, mug]);
}

function relish(heap: (at: number) => Cast, count: number): Cast {
  return joined([
    lathe(
      [
        [0, 0.5],
        [3.4, 0.6],
        [5, 2],
        [5.2, 1.8],
        [3.4, 0],
        [0, 0],
      ],
      (_, v) => plain(v > 0.4 && v < 0.55 ? 0x2c4a3a : 0xe9e2cf, 1.6),
      40,
      5,
    ),
    ...Array.from({ length: count }, (_, at) => {
      const share = at / count;
      const turn = at * 2.4;
      const far = Math.sqrt(1 - share) * 2.8;
      return placed(heap(at), {
        at: [Math.cos(turn) * far, 1.1 + share * 2.2, Math.sin(turn) * far],
        turn: [Math.sin(at) * 0.6, at, Math.cos(at * 3) * 0.6],
      });
    }),
  ]);
}

const grated = (at: number) => ball(0.95, () => plain(at % 4 ? 0xe5683a : 0xf6b49a, 1.4), 9);

interface Laid {
  cast: () => Cast;
  x: number;
  z: number;
  turn: number;
  sign?: readonly [name: string, price: string];
}

const LAID: readonly Laid[] = [
  { cast: napolitan, x: -106, z: -72, turn: 0.55, sign: ["ナポリタン", "780"] },
  { cast: ramen, x: -112, z: -12, turn: 0.35, sign: ["ラーメン", "650"] },
  { cast: curry, x: -110, z: 46, turn: -0.2, sign: ["カレー", "600"] },
  { cast: () => relish(() => leek(0.84), 34), x: -92, z: 94, turn: 0 },
  { cast: () => relish(grated, 26), x: -70, z: 102, turn: 0 },
  { cast: melon, x: 100, z: -80, turn: 0, sign: ["クリームソーダ", "550"] },
  { cast: omelet, x: 112, z: -30, turn: -0.16, sign: ["オムライス", "850"] },
  { cast: beer, x: 104, z: 24, turn: 0.5, sign: ["瓶ビール", "600"] },
  { cast: pudding, x: 108, z: 78, turn: 0, sign: ["プリン", "400"] },
];

const NAMED = "紅白鍋";
export const TAG_WORDS = NAMED + LAID.flatMap(({ sign }) => sign?.[0] ?? "").join("");

export function samples(shelf: number): Mesh[] {
  return LAID.map(
    ({ cast, x, z, turn }) =>
      new Mesh(
        geometryOf(placed(cast(), { at: [x, shelf, z], turn: [0, turn, 0], size: SCALE })),
        coated(),
      ),
  );
}

export function tags(shelf: number): Card[] {
  const set = (sign: readonly [string, string], x: number, z: number): Card => ({
    print: tag(...sign),
    at: [x, shelf + 4, z],
    turn: mix(-0.07, 0.07, (Math.abs(x * 7 + z * 13) % 10) / 10),
    lean: 0.5,
    wide: 18,
    high: 9,
    light: 0.94,
  });
  return [
    set([NAMED, "2,400"], -30, 98),
    ...LAID.flatMap(({ sign, x, z }) => (sign ? [set(sign, x - Math.sign(x) * 4, z + 23)] : [])),
  ];
}

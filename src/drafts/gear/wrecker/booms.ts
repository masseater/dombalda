import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import type { Label } from "#/label/index.ts";
import type { Paints } from "./paints.ts";
import { boss, drum, girder, print, SIDES, striped } from "./parts.ts";
import type { Station } from "./parts.ts";

export const NECK: V3 = [2.4, 16.6, 0];
export const NAPE: V3 = [4.5, 19.9, 0];
export const HEAD: V3 = [7.0, 20.7, 0];

const THROAT: readonly Station[] = [
  { x: 1.5, y: 15.1, up: 1.0, down: 1.4, wide: 2.3, chop: 0.3 },
  { x: 2.4, y: 16.6, up: 1.55, down: 1.75, wide: 2.7, chop: 0.4 },
  { x: 3.5, y: 18.4, up: 1.6, down: 1.7, wide: 2.7, chop: 0.4 },
  { x: 4.5, y: 19.9, up: 1.35, down: 1.45, wide: 2.5, chop: 0.4 },
  { x: 4.95, y: 20.6, up: 0.9, down: 1.0, wide: 2.2, chop: 0.3 },
];

export function neck(k: Kit, p: Paints): Piece {
  const hoses = SIDES.flatMap((s) =>
    [0, 1, 2].map((i) =>
      k.hose(
        [
          [1.4 - i * 0.34, 15.4 + i * 0.3, s * (0.5 + i * 0.3)],
          [1.0 - i * 0.24, 17.5 + i * 0.3, s * (0.55 + i * 0.32)],
          [2.0 - i * 0.2, 19.4 + i * 0.32, s * (0.55 + i * 0.3)],
          [3.6, 20.2 + i * 0.16, s * (0.5 + i * 0.26)],
        ],
        0.13,
        p.rubber,
        9,
      ),
    ),
  );
  return joined(
    girder(k, THROAT, p.body),
    boss(k, p, 1.2, 3.1, p.frame).at(...NECK),
    ...SIDES.map((s) => drum(k, 0.6, 0.5, p.frame, 14).at(4.95, 18.2, s * 1.45)),
    ...(k.fine ? hoses : []),
  );
}

const square = (x: number, y: number, high: number, wide: number): V3[] => [
  [x, y + high / 2, wide / 2],
  [x, y + high / 2, -wide / 2],
  [x, y - high / 2, -wide / 2],
  [x, y - high / 2, wide / 2],
];

const CREST: readonly Station[] = [
  { x: 3.1, y: 19.9, up: 0.85, down: 0.8, wide: 1.9, chop: 0.3 },
  { x: 4.3, y: 20.35, up: 1.3, down: 1.3, wide: 2.3, chop: 0.35 },
  { x: 5.6, y: 20.65, up: 1.25, down: 1.25, wide: 2.3, chop: 0.35 },
  { x: 6.5, y: 20.7, up: 1.15, down: 1.15, wide: 2.3, chop: 0.35 },
];

export function sleeve(k: Kit, p: Paints): Piece {
  const collar = k.hull([square(6.15, 20.7, 2.5, 2.5), square(6.7, 20.7, 2.5, 2.5)], p.pale, {
    bevel: 0.07,
    wear: 0.12,
  });
  return joined(girder(k, CREST, p.body), collar, boss(k, p, 1.05, 2.95, p.frame).at(...NAPE));
}

export const STAGE = 3.2;

export function telescope(k: Kit, p: Paints, nth: number): Piece {
  const size = 1.72 - nth * 0.24;
  const paint = nth % 2 ? p.body : p.pale;
  return joined(
    k.hull([square(-STAGE + 0.2, 0, size, size), square(0, 0, size, size)], paint, {
      bevel: 0.07,
      wear: 0.14,
    }),
    k.hull(
      [square(-0.42, 0, size + 0.18, size + 0.18), square(0.02, 0, size + 0.18, size + 0.18)],
      p.yellow,
      {
        bevel: 0.04,
        wear: 0,
      },
    ),
  );
}

function knuckle(k: Kit, p: Paints, high: number, r: number): Piece {
  const post = k.turn(
    [
      [0, -high / 2 - 0.12],
      [r * 0.7, -high / 2 - 0.12],
      [r, -high / 2],
      [r, high / 2],
      [r * 0.7, high / 2 + 0.12],
      [0, high / 2 + 0.12],
    ],
    p.cast,
    { sides: 16 },
  );
  const cap = joined(
    k.turn(
      [
        [r * 0.45, high / 2],
        [r * 0.45, high / 2 + 0.3],
        [0, high / 2 + 0.3],
      ],
      p.frame,
      { sides: 10 },
    ),
  );
  return joined(post, cap, cap.copy().flip("y"));
}

interface Segment {
  from: P2;
  to: P2;
  up: readonly [number, number];
  down: readonly [number, number];
  wide: readonly [number, number];
}

function segment(
  k: Kit,
  p: Paints,
  { from, to, up, down, wide }: Segment,
  marks: Label | null,
): Piece {
  const at = (share: number, extra = 0): Station => {
    const swell = Math.sin(Math.min(1, share * 1.4) * Math.PI) * 0.12 * up[0];
    return {
      x: from[0] + (to[0] - from[0]) * share,
      y: from[1] + (to[1] - from[1]) * share,
      up: up[0] + (up[1] - up[0]) * share + swell + extra,
      down: down[0] + (down[1] - down[0]) * share + extra,
      wide: wide[0] + (wide[1] - wide[0]) * share,
    };
  };
  const box = girder(
    k,
    [0.99, 0.72, 0.42, 0.18, 0.08].map((share) => at(share)),
    p.body,
    { lip: 0.07 },
  );
  const fork = (y: number) =>
    k.hull(
      [0.12, -0.075].map((share): V3[] => {
        const { x, y: mid, wide: w } = at(Math.max(0, share));
        const back = share < 0 ? 0.45 : 0;
        const half = share < 0 ? w * 0.42 : w * 0.5;
        const high = y * up[0];
        return [
          [x + back, mid + high + 0.16, half],
          [x + back, mid + high + 0.16, -half],
          [x + back, mid + high - 0.16, -half],
          [x + back, mid + high - 0.16, half],
        ];
      }),
      p.body,
      { bevel: 0.05, wear: 0 },
    );
  const middle = at(0.6);
  const plate =
    marks &&
    k
      .stamp(k.block(marks.wide, marks.high, 0.04, p.body, 0, 0), marks)
      .at(middle.x, middle.y + 0.06, middle.wide / 2 + 0.02);
  return joined(
    box,
    fork(0.72),
    fork(-0.72),
    knuckle(k, p, up[0] * 1.95, wide[0] * 0.36).at(from[0], from[1], 0),
    plate,
    plate?.copy().flip("z"),
  );
}

export const TAIL: readonly P2[] = [
  [-6.8, 15.5],
  [-14.0, 16.5],
  [-21.0, 16.9],
  [-27.2, 16.5],
];

export function tailOne(k: Kit, p: Paints): Piece {
  const marks = print(4.4, 1.3, [
    { text: "ロングブーム", at: [2.2, 0.42], size: 0.62, fill: "#f3f1ea", weight: 900 },
    {
      text: "最大作業半径 27.0m",
      at: [2.2, 0.98],
      size: 0.36,
      fill: "#f3f1ea",
    },
  ]);
  return segment(
    k,
    p,
    { from: TAIL[0]!, to: TAIL[1]!, up: [1.5, 1.0], down: [1.55, 1.05], wide: [2.3, 1.75] },
    marks,
  );
}

export function tailTwo(k: Kit, p: Paints): Piece {
  return segment(
    k,
    p,
    { from: TAIL[1]!, to: TAIL[2]!, up: [1.0, 0.7], down: [1.05, 0.72], wide: [1.7, 1.35] },
    null,
  );
}

export function tailThree(k: Kit, p: Paints): Piece {
  const [x, y] = TAIL[3]!;
  return joined(
    segment(
      k,
      p,
      { from: TAIL[2]!, to: TAIL[3]!, up: [0.7, 0.45], down: [0.72, 0.45], wide: [1.3, 1.0] },
      null,
    ),
    ...SIDES.map((s) => striped(k, 1.8, 0.7, 0.05, p.yellow).at(x + 1.5, y + 0.05, s * 0.53)),
    drum(k, 0.75, 0.4, p.cast, 20).at(x, y, 0),
    drum(k, 0.3, 1.2, p.frame, 12).at(x, y, 0),
  );
}

export function wreckingBall(k: Kit, p: Paints): { chain: Piece; ball: Piece; drop: number } {
  const drop = 3.1;
  const link = (y: number, turned: number) =>
    k
      .tube(
        Array.from({ length: 9 }, (_, i): V3 => {
          const a = (i / 8) * Math.PI * 2;
          return [Math.cos(a) * 0.2, Math.sin(a) * 0.34, 0];
        }),
        0.075,
        p.cast,
        { sides: 5 },
      )
      .turn(0, turned, 0)
      .at(0, y, 0);
  const chain = k.fine
    ? joined(...[-0.95, -1.45, -1.95, -2.45].map((y, i) => link(y, i % 2 ? 90 : 0)))
    : k.rod([0, -0.4, 0], [0, -drop, 0], 0.16, p.cast, 4);
  const r = 1.75;
  const round = Array.from({ length: 9 }, (_, i): P2 => {
    const a = (-90 + (i / 8) * 180) * (Math.PI / 180);
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const ball = joined(
    k.turn(round, p.cast, { sides: 20, smooth: 60 }),
    k.turn(
      [
        [0.5, r - 0.12],
        [0.42, r + 0.3],
        [0.2, r + 0.42],
        [0, r + 0.42],
      ],
      p.frame,
      { sides: 12 },
    ),
  );
  return { chain, ball: ball.at(0, -drop - r + 0.3, 0), drop };
}

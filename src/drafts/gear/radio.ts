import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import { beam, laid, pipe } from "./steel.ts";

export function dish(k: Kit, radius: number, shell: number, frame: number): Piece {
  const drum: P2[] = [
    [radius * 0.22, -radius * 0.62],
    [radius * 0.94, -radius * 0.18],
    [radius, 0],
    [radius, radius * 0.5],
    [radius * 0.72, radius * 0.62],
    [0, radius * 0.68],
  ];
  const back = -radius * 0.62;
  return joined(
    k.turn(drum, shell, { sides: 16, smooth: 40 }).turn(0, 0, -90),
    k.fine && k.rod([back - 0.5, 0, 0], [back + 0.1, 0, 0], radius * 0.24, frame, 8),
    k.fine && pipe([back - 0.4, -radius, 0], [back - 0.4, radius, 0], 0.09, frame),
    k.fine && pipe([back - 0.4, radius * 0.8, 0], [-0.1, radius * 0.5, 0], 0.05, frame),
  );
}

export function aerial(k: Kit, high: number, shell: number, frame: number): Piece {
  const box = k.block(0.22, high, 0.62, shell, 0.05, 0).at(0.34, 0, 0);
  if (!k.fine) return box;
  const arm = (y: number) =>
    beam([-0.1, y, 0], [0.3, y, 0], [0, 1, 0], { wide: 0.1, paint: frame });
  return joined(box, arm(high * 0.36), arm(-high * 0.36));
}

export function batwing(k: Kit, high: number, paint: number): Piece {
  const reach = high * 0.36;
  const outline: V3[] = [
    [0.18, high / 2, 0],
    [reach, high / 2, 0],
    [reach * 0.55, 0, 0],
    [reach, -high / 2, 0],
    [0.18, -high / 2, 0],
  ];
  const fin = (turn: number) =>
    joined(
      ...outline.slice(1).map((spot, n) => pipe(outline[n]!, spot, 0.045, paint, k.fine ? 5 : 3)),
      k.fine && pipe([0.18, high * 0.22, 0], [reach * 0.76, high * 0.22, 0], 0.03, paint, 3),
      k.fine && pipe([0.18, -high * 0.22, 0], [reach * 0.76, -high * 0.22, 0], 0.03, paint, 3),
    ).turn(0, turn, 0);
  return joined(fin(0), fin(90), fin(180), fin(270));
}

export function beacon(k: Kit, radius: number, lamp: number, frame: number): Piece {
  const r = radius;
  return joined(
    k.turn(
      [
        [r * 0.9, 0],
        [r, r * 0.3],
        [r, r * 1.7],
        [r * 0.6, r * 2.2],
        [0, r * 2.3],
      ],
      lamp,
      { sides: 10 },
    ),
    k.fine &&
      k.turn(
        [
          [r * 1.2, -r * 0.5],
          [r * 1.2, 0],
          [0, 0],
        ],
        frame,
        { sides: 10 },
      ),
  );
}

export function insulator(k: Kit, from: V3, to: V3, discs: number, paint: number): Piece {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  if (!k.fine) return pipe(from, to, 0.13, paint, 4);
  const step = long / discs;
  const line = Array.from({ length: discs }, (_, n): P2[] => [
    [0.05, n * step + step * 0.12],
    [0.17, n * step + step * 0.42],
    [0.05, n * step + step * 0.8],
  ]).flat();
  return laid(k.turn(line, paint, { sides: 7, smooth: 80 }).turn(0, 0, -90), from, to, [0, 1, 0]);
}

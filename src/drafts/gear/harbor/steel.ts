import { joined, Piece } from "#/forge/index.ts";
import type { Kit, P2, V3 } from "#/forge/index.ts";

export const huesOf = (k: Kit) => ({
  first: k.paint({ color: 0xdcdcdc, rough: 0.55, team: "first" }),
  faded: k.paint({ color: 0xf4f4f4, rough: 0.68, team: "first" }),
  deep: k.paint({ color: 0xa2a2a2, rough: 0.58, team: "first" }),
  kin: k.paint({ color: 0xf2f2f2, rough: 0.58, team: "third" }),
  tide: k.paint({ color: 0xa6a6a6, rough: 0.6, team: "third" }),
  chalk: k.paint({ color: 0xfbfaf5, rough: 0.5, team: "second" }),
  pitch: k.paint({ color: 0x2b2e32, rough: 0.44, metal: 0.5 }),
  bone: k.paint({ color: 0xc6c4bd, rough: 0.55, team: "second" }),
  gold: k.paint({ color: 0xd79a12, rough: 0.5 }),
  ink: k.paint({ color: 0x1f2124, rough: 0.6 }),
  steel: k.paint({ color: 0x4d5054, rough: 0.5, metal: 0.55 }),
  bare: k.paint({ color: 0x8b8f92, rough: 0.34, metal: 0.8 }),
  rope: k.paint({ color: 0x35332f, rough: 0.5, metal: 0.5 }),
  chrome: k.paint({ color: 0xd2d5d8, rough: 0.16, metal: 0.95 }),
  rubber: k.paint({ color: 0x1b1c1e, rough: 0.94 }),
  ivory: k.paint({ color: 0xddd6c4, rough: 0.34 }),
  silver: k.paint({ color: 0xcfd2d1, rough: 0.42 }),
  ballast: k.paint({ color: 0x8e8b83, rough: 0.96 }),
  glass: k.paint({ color: 0x0c1418, rough: 0.07, metal: 0.4 }),
  lamp: k.paint({ color: 0xffffff, rough: 0.2, glow: 1.6, beam: 0.6, team: "lamp" }),
  warm: k.paint({ color: 0xffd9a0, rough: 0.4, glow: 1.1 }),
  work: k.paint({ color: 0xffdcae, rough: 0.3, glow: 2, beam: 2 }),
});

export function stock(k: Kit, x: number, y: number, z: number, paint: number, ridge = 0.45): Piece {
  const p = k.block(x, y, z, paint, 0, 0);
  p.ridge.fill(ridge);
  return p;
}

export function strut(k: Kit, from: V3, to: V3, wide: number, high: number, paint: number): Piece {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  return stock(k, long, high, wide, paint)
    .at(long / 2, 0, 0)
    .aim(from, to);
}

const roundness = (k: Kit, sides: number): number =>
  k.fine ? sides : Math.max(6, Math.round(sides * 0.55));

export function disc(k: Kit, radius: number, wide: number, paint: number, sides = 20): Piece {
  const rim = Math.min(0.12, wide / 4);
  const [r, w] = [radius, wide / 2];
  const line: P2[] = k.fine
    ? [
        [0, -w],
        [r - rim, -w],
        [r, rim - w],
        [r, w - rim],
        [r - rim, w],
        [0, w],
      ]
    : [
        [0, -w],
        [r, -w],
        [r, w],
        [0, w],
      ];
  return k.turn(line, paint, { sides: roundness(k, sides) }).turn(90, 0, 0);
}

export function sheaves(k: Kit, count: number, radius: number, wide: number, paint: number): Piece {
  const { ink } = huesOf(k);
  const half = (count * wide) / 2;
  if (!k.fine) return disc(k, radius, half * 2, paint, 16);
  const grooves = Array.from({ length: count }, (_, i): P2[] => [
    [radius, (i + 0.06) * wide - half],
    [radius * 0.84, (i + 0.5) * wide - half],
    [radius, (i + 0.94) * wide - half],
  ]);
  const line: P2[] = [[0, -half], ...grooves.flat(), [0, half]];
  return joined(
    k.turn(line, paint, { sides: 18 }).turn(90, 0, 0),
    disc(k, radius * 0.34, half * 2 + wide * 0.5, ink, 8),
  );
}

export function railing(k: Kit, path: readonly V3[], paint: number, high = 1.1): Piece | null {
  if (!k.fine) return null;
  const all = new Piece();
  const up = ([x, y, z]: V3, by: number): V3 => [x, y + by, z];
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const steps = Math.max(1, Math.round(long / 1.5));
    all.add(strut(k, up(a, high), up(b, high), 0.08, 0.08, paint));
    all.add(strut(k, up(a, high * 0.52), up(b, high * 0.52), 0.06, 0.06, paint));
    for (let n = i === 1 ? 0 : 1; n <= steps; n++) {
      const foot = a.map((v, q) => v + ((b[q]! - v) * n) / steps) as unknown as V3;
      all.add(strut(k, foot, up(foot, high), 0.08, 0.08, paint));
    }
  }
  return all;
}

export function ladder(k: Kit, high: number, paint: number, wide = 0.62): Piece | null {
  if (!k.fine) return null;
  const rungs = Math.floor(high / 0.42);
  return joined(
    ...[-1, 1].map((s) => stock(k, 0.07, high, 0.09, paint).at(0, high / 2, (s * wide) / 2)),
    ...Array.from({ length: rungs }, (_, i) =>
      stock(k, 0.05, 0.05, wide, paint).at(0, 0.3 + i * 0.42, 0),
    ),
  );
}

export function louver(k: Kit, wide: number, high: number, paint: number): Piece {
  const pitch = k.fine ? 0.26 : 1.2;
  return k.corrugated(high, wide, paint, pitch, 0.1).turn(0, 0, 90);
}

export function barrel(k: Kit, long: number, radius: number, paint: number): Piece {
  const { ink } = huesOf(k);
  const r = radius;
  const line: P2[] = [
    [0, 0],
    [r, 0],
    [r, long - r * 0.7],
    [r * 1.14, long - r * 0.7],
    [r * 1.14, long],
    [r * 0.6, long],
  ];
  return joined(
    k.turn(line, paint, { sides: roundness(k, 14) }).turn(0, 0, -90),
    disc(k, radius * 1.05, radius * 1.5, ink, 10),
    k.fine && k.rod([r, r * 1.2, 0], [long * 0.92, r * 1.2, 0], r * 0.16, ink, 6),
  );
}

export function piston(k: Kit, long: number, radius: number): Piece {
  const { chrome, ink } = huesOf(k);
  return joined(
    k.rod([0, 0, 0], [long, 0, 0], radius, chrome, 12),
    disc(k, radius * 1.6, radius * 2, ink, 10),
  );
}

export function flood(k: Kit, radius: number, rim: number, lens: number): Piece {
  if (!k.fine)
    return joined(
      disc(k, radius, radius * 0.8, rim, 14).turn(0, 90, 0),
      disc(k, radius * 0.8, radius * 0.5, lens, 12)
        .turn(0, 90, 0)
        .at(radius * 0.2, 0, 0),
    );
  const line: P2[] = [
    [0, -radius * 0.7],
    [radius * 0.55, -radius * 0.7],
    [radius, 0],
    [radius, radius * 0.22],
    [radius * 0.84, radius * 0.22],
    [radius * 0.8, radius * 0.06],
  ];
  const glass: P2[] = [
    [radius * 0.82, radius * 0.06],
    [radius * 0.5, radius * 0.14],
    [0, radius * 0.17],
  ];
  return joined(
    k.turn(line, rim, { sides: 14 }),
    k.turn(glass, lens, { sides: 14, smooth: 60 }),
  ).turn(0, 0, -90);
}

export function worklight(k: Kit, from: V3, at: V3, to: V3, size = 1): Piece {
  const { ink, steel, work } = huesOf(k);
  if (!k.fine) return k.panel(0.78, 0.46, work).turn(0, 90, 0).grow(size).aim(at, to);
  const lens = stock(k, 0.05, 0.46, 0.78, work, 0).at(0.13, 0, 0);
  const head = joined(
    lens,
    stock(k, 0.26, 0.62, 0.94, ink, 0.3),
    stock(k, 0.34, 0.04, 0.98, ink, 0.3).at(0.24, 0.33, 0),
    stock(k, 0.12, 0.74, 1.12, steel, 0.4).at(-0.06, 0, 0),
  );
  return joined(strut(k, from, at, 0.13, 0.13, steel), head.grow(size).aim(at, to));
}

export function beacon(k: Kit, paint: number): Piece {
  const { ink } = huesOf(k);
  const dome: P2[] = [
    [0.3, 0.16],
    [0.3, 0.52],
    [0.2, 0.68],
    [0, 0.72],
  ];
  return joined(
    k.turn(
      [
        [0.4, 0],
        [0.36, 0.16],
        [0, 0.16],
      ],
      ink,
      { sides: 10 },
    ),
    k.turn(dome, paint, { sides: 10 }),
  );
}

export function links(k: Kit, long: number, size: number, paint: number): Piece {
  if (!k.fine) return stock(k, size * 0.6, long, size * 0.6, paint).at(0, -long / 2, 0);
  const pitch = size * 1.1;
  const count = Math.max(1, Math.round(long / pitch));
  return joined(
    ...Array.from({ length: count }, (_, i) =>
      stock(k, size, size * 1.5, size * 0.34, paint)
        .turn(0, i % 2 ? 90 : 0, 0)
        .at(0, -(i + 0.5) * pitch, 0),
    ),
  );
}

export function hoses(k: Kit, runs: readonly (readonly V3[])[], radius: number, paint: number) {
  return k.fine && joined(...runs.map((run) => k.tube(run, radius, paint, { sides: 7 })));
}

export function bend(from: V3, by: V3, to: V3, steps = 7): V3[] {
  return Array.from({ length: steps + 1 }, (_, i): V3 => {
    const s = i / steps;
    const [a, b, c] = [(1 - s) * (1 - s), 2 * s * (1 - s), s * s];
    return [0, 1, 2].map((q) => a * from[q]! + b * by[q]! + c * to[q]!) as unknown as V3;
  });
}

import { joined, Piece } from "#/forge/index.ts";
import type { Kit, P2, V3 } from "#/forge/index.ts";
import { beam, pipe, RING } from "./steel.ts";

export interface TruckPaints {
  first: number;
  second: number;
  dark: number;
  frame: number;
  steel: number;
  rubber: number;
  rim: number;
  glass: number;
  head: number;
  tail: number;
  amber: number;
  lamp: number;
}

export function truckPaints(k: Kit): TruckPaints {
  return {
    first: k.paint({ color: 0xffffff, rough: 0.42, team: "first" }),
    second: k.paint({ color: 0xffffff, rough: 0.45, team: "second" }),
    dark: k.paint({ color: 0x1c1d1f, rough: 0.7 }),
    frame: k.paint({ color: 0x3a3d40, rough: 0.62 }),
    steel: k.paint({ color: 0x9a9ea0, rough: 0.42, metal: 0.6 }),
    rubber: k.paint({ color: 0x1a1a1a, rough: 0.94 }),
    rim: k.paint({ color: 0xb9b8ae, rough: 0.5 }),
    glass: k.paint({ color: 0x121a1e, rough: 0.06, metal: 0.25 }),
    head: k.paint({ color: 0xfff2d8, rough: 0.2, glow: 1.6 }),
    tail: k.paint({ color: 0xd01a10, rough: 0.3, glow: 0.7 }),
    amber: k.paint({ color: 0xff8a14, rough: 0.3, glow: 0.6 }),
    lamp: k.paint({ color: 0xffffff, rough: 0.25, glow: 1.6, team: "lamp" }),
  };
}

export const box = (k: Kit, size: V3, spot: V3, paint: number, bevel = 0.05): Piece =>
  k.block(...size, paint, bevel, 0.12).at(...spot);

export interface Tyre {
  radius: number;
  wide: number;
  rim?: number;
  lugs?: number;
}

export function wheel(k: Kit, p: TruckPaints, tyre: Tyre): Piece {
  const { radius: r, wide, rim = 0.58, lugs = 0 } = tyre;
  const w = wide / 2;
  const line: P2[] = [
    [r * rim, -w * 0.86],
    [r * 0.86, -w],
    [r * 0.97, -w * 0.82],
    [r, -w * 0.6],
    [r, w * 0.6],
    [r * 0.97, w * 0.82],
    [r * 0.86, w],
    [r * rim, w * 0.86],
  ];
  const flat: P2[] = k.fine ? line : [line[1]!, line[3]!, line[4]!, line[6]!];
  const dish: P2[] = [
    [r * rim * 1.02, w * 0.86],
    [r * 0.48, w * 0.2],
    [r * 0.24, w * 0.28],
    [r * 0.2, w * 0.56],
    [0, w * 0.56],
  ];
  const all = new Piece();
  all.add(k.turn(flat, p.rubber, { sides: k.fine ? 22 : 20, smooth: 40 }));
  for (const s of [1, -1] as const) {
    const face = k.fine
      ? dish
      : ([
          [r * rim * 1.2, w * 0.9],
          [0, w * 0.6],
        ] as P2[]);
    const cap = k.turn(face, p.rim, { sides: 14, smooth: 30 });
    all.add(s > 0 ? cap : cap.flip("y"));
  }
  if (k.fine && lugs)
    for (let n = 0; n < lugs; n++)
      for (const s of [1, -1]) {
        const turn = ((n + (s > 0 ? 0.5 : 0)) / lugs) * 360;
        all.add(
          k
            .block(r * 0.17, r * 0.05, w * 0.84, p.rubber, 0, 0)
            .turn(0, s * 16, 0)
            .at(0, r * 1.005, s * w * 0.47)
            .turn(0, 0, turn)
            .turn(-90, 0, 0),
        );
      }
  if (k.fine)
    all.add(
      k.bolts(
        Array.from({ length: 8 }, (_, n): V3 => {
          const a = (n / 8) * Math.PI * 2;
          return [Math.cos(a) * r * 0.32, w * 0.27, Math.sin(a) * r * 0.32];
        }),
        r * 0.035,
        r * 0.05,
        p.steel,
      )!,
    );
  return all.turn(90, 0, 0);
}

export function lampPair(k: Kit, size: P2, spot: V3, paint: number, dark: number): Piece {
  const [wide, high] = size;
  const [x, y, z] = spot;
  return joined(
    ...[1, -1].flatMap((s) => [
      box(k, [0.08, high, wide], [x, y, s * z], paint, 0.02),
      k.fine && box(k, [0.05, high + 0.08, wide + 0.08], [x - 0.03, y, s * z], dark, 0),
    ]),
  );
}

export function ladder(from: V3, to: V3, wide: number, steps: number, paint: number): Piece {
  const all = new Piece();
  for (const s of [-1, 1])
    all.add(
      beam([from[0], from[1], from[2] + s * wide], [to[0], to[1], to[2] + s * wide], [1, 0, 0], {
        wide: 0.06,
        paint,
      }),
    );
  for (let n = 0; n < steps; n++) {
    const t = (n + 0.5) / steps;
    const at = [0, 1, 2].map((i) => from[i]! + (to[i]! - from[i]!) * t) as unknown as V3;
    all.add(pipe([at[0], at[1], at[2] - wide], [at[0], at[1], at[2] + wide], 0.028, paint, 4));
  }
  return all;
}

export function rail(path: readonly V3[], high: number, paint: number, thick = 0.028): Piece {
  const all = new Piece();
  path.forEach((at, n) => {
    all.add(pipe(at, [at[0], at[1] + high, at[2]], thick, paint, 4));
    const next = path[n + 1];
    if (!next) return;
    for (const share of [1, 0.52])
      all.add(
        pipe(
          [at[0], at[1] + high * share, at[2]],
          [next[0], next[1] + high * share, next[2]],
          thick,
          paint,
          4,
        ),
      );
  });
  return all;
}

export function heap(k: Kit, size: V3, paint: number, seed = 1): Piece {
  const [wide, high, deep] = size;
  const [nx, nz] = k.fine ? [11, 8] : [4, 3];
  const wave = (x: number, z: number) =>
    Math.sin(x * 2.1 + seed) * 0.5 +
    Math.sin(z * 2.7 + seed * 2.3) * 0.35 +
    Math.sin((x + z) * 4.7 + seed * 5.1) * 0.22;
  const top = (u: number, v: number) => {
    const out = Math.max(Math.abs(u), Math.abs(v) * 0.94);
    const dome = Math.max(0, 1 - out ** 2.4);
    return high * (dome * (0.86 + 0.14 * wave(u * wide, v * deep)) + 0.02);
  };
  const p = new Piece();
  const at = (i: number, j: number): V3 => {
    const [u, v] = [(i / nx) * 2 - 1, (j / nz) * 2 - 1];
    return [(u * wide) / 2, top(u, v), (v * deep) / 2];
  };
  const rows = Array.from({ length: nx + 1 }, (_, i) =>
    Array.from({ length: nz + 1 }, (__, j) => {
      const [a, b] = [at(Math.max(0, i - 1), j), at(Math.min(nx, i + 1), j)];
      const [c, d] = [at(i, Math.max(0, j - 1)), at(i, Math.min(nz, j + 1))];
      const slope: V3 = [
        -(b[1] - a[1]) / (b[0] - a[0] || 1),
        1,
        -(d[1] - c[1]) / (d[2] - c[2] || 1),
      ];
      const long = Math.hypot(...slope);
      return p.point(at(i, j), [slope[0] / long, slope[1] / long, slope[2] / long], paint);
    }),
  );
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++)
      p.quad(rows[i]![j]!, rows[i + 1]![j]!, rows[i + 1]![j + 1]!, rows[i]![j + 1]!, [0, 1, 0]);
  return p;
}

export function lump(k: Kit, radius: number, paint: number, seed: number): Piece {
  const line: P2[] = [
    [0, -radius * 0.8],
    [radius * (0.72 + (seed % 3) * 0.1), -radius * 0.42],
    [radius * (0.9 + (seed % 2) * 0.16), radius * 0.12],
    [radius * 0.58, radius * 0.62],
    [0, radius * 0.8],
  ];
  return k
    .turn(line, paint, { sides: k.fine ? 6 : 8, smooth: 20 })
    .turn(seed * 47, seed * 81, seed * 23);
}

export function posts(k: Kit, half: P2, y: P2, x: number, thick: number, paint: number): Piece {
  const [hx, hz] = half;
  return joined(
    ...RING.map(([u, v]) =>
      box(k, [thick, y[1] - y[0], thick], [x + u * hx, (y[0] + y[1]) / 2, v * hz], paint, 0.02),
    ),
  );
}

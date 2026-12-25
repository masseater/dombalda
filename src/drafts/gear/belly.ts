import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece } from "#/forge/index.ts";
import { railPaints } from "./rail-paints.ts";

export function inverter(k: Kit, long: number): Piece {
  const p = railPaints(k);
  const [high, wide] = [0.95, 1.5];
  const front = wide / 2;
  return joined(
    k.block(long, high, wide, p.frame, 0, 0),
    k.fine &&
      k.corrugated(long * 0.52, high * 0.62, p.steel, 0.16, 0.14).at(long * 0.18, 0, front + 0.16),
    ...[-1, 1].map(
      (s) =>
        k.fine &&
        k.block(long * 0.56, 0.06, 0.24, p.iron, 0, 0).at(long * 0.18, s * high * 0.34, front),
    ),
    k.fine && k.block(long * 0.3, high * 0.7, 0.05, p.cooler, 0, 0).at(-long * 0.3, 0, front),
    k.fine && k.block(0.05, 0.26, 0.05, p.trim, 0, 0).at(-long * 0.2, 0, front + 0.05),
    k.fine && k.panel(0.26, 0.18, p.mark).at(-long * 0.34, 0.12, front + 0.03),
  );
}

export function tank(k: Kit, long: number, radius: number): Piece | null {
  if (!k.fine) return null;
  const p = railPaints(k);
  const half = long / 2;
  const profile: readonly P2[] = [
    [0, -half],
    [radius * 0.7, -half + radius * 0.16],
    [radius, -half + radius * 0.6],
    [radius, half - radius * 0.6],
    [radius * 0.7, half - radius * 0.16],
    [0, half],
  ];
  const band = [
    [radius + 0.03, -0.05],
    [radius + 0.03, 0.05],
  ] as const;
  return joined(
    k.turn(profile, p.frame, { sides: 11, smooth: 60 }),
    ...[-0.25, 0.25].map((s) => k.turn(band, p.iron, { sides: 11 }).at(0, s * long, 0)),
  ).turn(0, 0, 90);
}

export function grids(k: Kit, long: number): Piece {
  const p = railPaints(k);
  const [high, wide] = [0.72, 1.2];
  if (!k.fine) return k.block(long, high, wide, p.hot, 0, 0);
  const plates = Array.from({ length: 7 }, (_, n) =>
    k.block(0.05, high * 0.8, wide, p.hot, 0, 0).at(((n + 0.5) / 7 - 0.5) * (long - 0.2), 0, 0),
  );
  const rails = [-1, 1].map((s) =>
    k.block(long, 0.09, 0.09, p.iron, 0, 0).at(0, (s * high) / 2, wide / 2),
  );
  return joined(...plates, ...rails);
}

export function scute(k: Kit, long: number, wide: number): Piece {
  const p = railPaints(k);
  const outline: P2[] = [
    [-long / 2, 0],
    [long / 2, 0],
    [long / 2 - 0.08, -0.62],
    [-long / 2 + 0.24, -0.82],
  ];
  return joined(
    k.prism(outline, wide, p.frame, { bevel: 0, wear: 0.1, smooth: 10 }),
    ...[-1, 1].map(
      (s) =>
        k.fine && k.block(long * 0.7, 0.05, 0.3, p.iron, 0, 0).at(0.05, -0.74, s * wide * 0.28),
    ),
    k.fine && k.block(0.3, 0.1, wide * 0.24, p.mark, 0, 0).at(0.1, -0.72, 0),
  );
}

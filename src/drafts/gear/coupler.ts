import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import { railPaints } from "./rail-paints.ts";

export function coupler(k: Kit, whole = true): Piece {
  const p = railPaints(k);
  if (!k.fine) return k.block(1, 1.1, 1.1, p.iron, 0, 0).at(0.2, -0.2, 0);
  const horn: readonly P2[] = [
    [0.3, 0],
    [0.3, 0.08],
    [0.2, 0.34],
    [0.12, 0.42],
    [0, 0.42],
  ];
  const pocket: readonly P2[] = [
    [0.3, 0.02],
    [0.2, -0.2],
    [0, -0.2],
  ];
  const pin = (y: number, z: number) => k.rod([0.66, y, z], [0.8, y, z], 0.07, p.copper, 7);
  return joined(
    k.rod([-0.9, 0, 0], [0.1, 0, 0], 0.2, p.iron, 8),
    k.block(0.7, 0.78, 1.12, p.frame, 0, 0).at(0.34, 0, 0),
    k.block(0.08, 0.86, 1.2, p.tread, 0, 0).at(0.66, 0, 0),
    k.turn(horn, p.tread, { sides: 10 }).turn(0, 0, -90).at(0.68, 0, -0.28),
    k.block(0.6, 0.42, 0.9, p.trim, 0, 0).at(0.36, -0.66, 0),
    k.block(0.05, 0.3, 0.74, p.copper, 0, 0).at(0.68, -0.66, 0),
    whole && k.turn(pocket, p.grime, { sides: 10 }).turn(0, 0, -90).at(0.7, 0, 0.28),
    whole && joined(pin(0.34, 0), pin(-0.34, 0), pin(0.34, 0.44)),
    whole && k.rod([0.3, 0.2, -0.5], [0.24, 0.3, -1.05], 0.05, p.iron, 6),
  );
}

export interface Hose {
  from: V3;
  to: V3;
  sag: number;
  radius: number;
  paint?: "rubber" | "mark" | "copper";
}

export function hose(k: Kit, { from, to, sag, radius, paint = "rubber" }: Hose): Piece {
  const p = railPaints(k);
  const way: V3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const long = Math.hypot(...way) || 1;
  const tip: V3 = [to[0] + (way[0] / long) * 0.1, to[1] - 0.24, to[2] + (way[2] / long) * 0.1];
  return joined(
    k.cable(from, to, sag, radius, p[paint], 4),
    k.fine && k.rod(to, tip, radius * 1.6, p.tread, 6),
  );
}

export function stump(k: Kit): Piece {
  const p = railPaints(k);
  const tears: readonly P2[] = [
    [-1.7, 0.2],
    [-1.3, -0.5],
    [-0.9, 0.1],
    [-0.4, -0.35],
    [0.2, 0.15],
    [0.7, -0.6],
    [1.1, 0.0],
    [1.7, 0.2],
    [1.7, 0.5],
    [-1.7, 0.5],
  ];
  if (!k.fine) return coupler(k, false);
  return joined(
    coupler(k, false),
    k.prism(tears, 0.05, p.torn, { bevel: 0, wear: 0 }).turn(0, 90, 0).at(-0.3, -0.5, 0),
    hose(k, { from: [-0.5, -0.1, 0.9], to: [0.5, -1.3, 1.1], sag: 0.5, radius: 0.08 }),
    hose(k, { from: [-0.5, 1.4, 1.5], to: [0.6, -0.2, 1.75], sag: 0.8, radius: 0.1 }),
    hose(k, { from: [-0.5, 1.6, -1.4], to: [0.5, 0.3, -1.6], sag: 1, radius: 0.1, paint: "mark" }),
  );
}

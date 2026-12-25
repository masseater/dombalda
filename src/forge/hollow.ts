import type { Piece } from "./piece.ts";
import { cast, frameOf, plant } from "./rays.ts";
import type { Tree } from "./rays.ts";

const AWAY = 80;
const LIFT = 0.012;
const RAYS = 56;
const NEAR = 0.82;
const fan = Array.from({ length: RAYS }, (_, i) => {
  const z = 1 - (i + 0.5) / RAYS;
  const a = i * 2.399963229728653;
  const r = Math.sqrt(1 - z * z);
  return [Math.cos(a) * r, Math.sin(a) * r, z] as const;
});

function open(tree: Tree, at: readonly number[], n: readonly number[]): boolean {
  const [nx = 0, ny = 0, nz = 1] = n;
  const [tx, ty, tz, ux, uy, uz] = frameOf(n);
  return fan.some(
    ([p, q, r]) =>
      cast(
        tree,
        at[0]! + nx * LIFT,
        at[1]! + ny * LIFT,
        at[2]! + nz * LIFT,
        tx * p + ux * q + nx * r,
        ty * p + uy * q + ny * r,
        tz * p + uz * q + nz * r,
        AWAY,
      ) >= AWAY,
  );
}

export function hollow(piece: Piece): void {
  const { bone, idx } = piece;
  const groups = Map.groupBy(
    Array.from({ length: idx.length / 3 }, (_, t) => t * 3),
    (t) => bone[idx[t]!]!,
  );
  const kept: number[] = [];
  for (const tris of groups.values()) {
    const own = tris.flatMap((t) => [idx[t]!, idx[t + 1]!, idx[t + 2]!]);
    const tree = plant(Float32Array.from(piece.pos), Uint32Array.from(own));
    for (let i = 0; i < own.length; i += 3) {
      const three = own.slice(i, i + 3);
      const [a, b, c] = [piece.spot(three[0]!), piece.spot(three[1]!), piece.spot(three[2]!)];
      const [u, v] = [b.map((value, k) => value - a[k]!), c.map((value, k) => value - a[k]!)];
      const n = [
        u[1]! * v[2]! - u[2]! * v[1]!,
        u[2]! * v[0]! - u[0]! * v[2]!,
        u[0]! * v[1]! - u[1]! * v[0]!,
      ];
      const long = Math.hypot(...n);
      if (long < 1e-9) continue;
      const out = n.map((value) => value / long);
      const mid = a.map((value, k) => (value + b[k]! + c[k]!) / 3);
      const spots = [mid, ...[a, b, c].map((e) => e.map((w, k) => mid[k]! + (w - mid[k]!) * NEAR))];
      if (spots.some((spot) => open(tree, spot, out))) kept.push(...three);
    }
  }
  idx.length = 0;
  for (const id of kept) idx.push(id);
}

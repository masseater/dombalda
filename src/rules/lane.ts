import { atan2, gap } from "#/math.ts";
import type { Arena, Dot } from "./arena.ts";
import { AKA } from "./names.ts";
import type { Side } from "./names.ts";

export interface Trail {
  size: number;
  points: readonly Dot[];
  at(along: number): Dot & { face: number };
  near(x: number, z: number): { along: number; off: number };
}

function trail(points: readonly Dot[]): Trail {
  const starts: number[] = [0];
  for (let at = 1; at < points.length; at++) {
    const a = points[at - 1]!;
    const b = points[at]!;
    starts.push(starts[at - 1]! + gap(a.x, a.z, b.x, b.z));
  }
  const size = starts.at(-1)!;
  return {
    size,
    points,
    at(along) {
      let leg = 0;
      while (leg < points.length - 2 && starts[leg + 1]! < along) leg++;
      const a = points[leg]!;
      const b = points[leg + 1]!;
      const long = starts[leg + 1]! - starts[leg]!;
      const share = Math.min(1, Math.max(0, (along - starts[leg]!) / long));
      return {
        x: a.x + (b.x - a.x) * share,
        z: a.z + (b.z - a.z) * share,
        face: atan2(b.z - a.z, b.x - a.x),
      };
    },
    near(x, z) {
      let best = { along: 0, off: Infinity };
      for (let leg = 0; leg < points.length - 1; leg++) {
        const a = points[leg]!;
        const b = points[leg + 1]!;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const share = Math.min(
          1,
          Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)),
        );
        const off = gap(x, z, a.x + dx * share, a.z + dz * share);
        if (off < best.off)
          best = { along: starts[leg]! + (starts[leg + 1]! - starts[leg]!) * share, off };
      }
      return best;
    },
  };
}

const KEPT = new Map<Arena, Trail[]>();

export function trailOf(arena: Arena, lane: number, side: Side): Trail {
  let trails = KEPT.get(arena);
  if (!trails) {
    trails = arena.lanes.flatMap((points) => [trail(points), trail(points.toReversed())]);
    KEPT.set(arena, trails);
  }
  return trails[lane * 2 + (side === AKA ? 0 : 1)]!;
}

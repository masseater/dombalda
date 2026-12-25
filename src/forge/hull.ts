import type { Piece, V3 } from "./piece.ts";
import { loft } from "./solids.ts";

export interface HullShape {
  bevel: number;
  wear: number;
  smooth: number;
}

interface Rim {
  spots: V3[];
  worn: number[];
}

const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const along = (from: V3, way: V3, by: number): V3 => [
  from[0] + way[0] * by,
  from[1] + way[1] * by,
  from[2] + way[2] * by,
];
const longOf = (v: V3) => Math.hypot(...v) || 1e-6;
const unit = (v: V3): V3 => {
  const long = longOf(v);
  return [v[0] / long, v[1] / long, v[2] / long];
};
const middleOf = (ring: readonly V3[]): V3 => {
  const n = ring.length;
  const sum = ring.reduce<V3>((all, each) => along(all, each, 1), [0, 0, 0]);
  return [sum[0] / n, sum[1] / n, sum[2] / n];
};

function rimOf(corners: readonly V3[], bevel: number, wear: number): Rim {
  const n = corners.length;
  const spots: V3[] = [];
  const worn: number[] = [];
  corners.forEach((corner, i) => {
    const sides = [corners[(i + n - 1) % n]!, corners[(i + 1) % n]!].map((next) => {
      const way = minus(next, corner);
      const cut = Math.min(bevel, longOf(way) * 0.3);
      const rub = Math.min(wear, longOf(way) * 0.46 - cut);
      return { way: unit(way), cut, rub };
    });
    const [before, after] = [sides[0]!, sides[1]!];
    if (wear > 0) {
      spots.push(along(corner, before.way, before.cut + before.rub));
      worn.push(0);
    }
    spots.push(along(corner, before.way, before.cut), along(corner, after.way, after.cut));
    worn.push(wear > 0 ? 1 : 0.4, wear > 0 ? 1 : 0.4);
    if (wear > 0) {
      spots.push(along(corner, after.way, after.cut + after.rub));
      worn.push(0);
    }
  });
  return { spots, worn };
}

function moved(rim: Rim, way: V3, by: number, inward = 0): Rim {
  const heart = middleOf(rim.spots);
  return {
    spots: rim.spots.map((spot) => along(along(spot, unit(minus(heart, spot)), inward), way, by)),
    worn: inward > 0 ? rim.worn.map(() => 1) : rim.worn,
  };
}

function capped(rims: readonly Rim[], bevel: number, wear: number): Rim[] {
  const ends = [rims[0]!, rims.at(-1)!].map((rim, i) => {
    const next = i ? rims.at(-2)! : rims[1]!;
    const way = minus(middleOf(next.spots), middleOf(rim.spots));
    const long = longOf(way);
    const lip = Math.min(bevel, long * 0.3);
    const edge = [moved(rim, unit(way), 0, lip), moved(rim, unit(way), lip)];
    edge[1]!.worn.fill(1);
    if (wear > 0 && long > (lip + wear) * 1.6) {
      const share = (lip + wear) / long;
      edge.push({
        spots: rim.spots.map((spot, k) => along(spot, minus(next.spots[k]!, spot), share)),
        worn: rim.worn,
      });
    }
    return edge;
  });
  return [...ends[0]!, ...rims.slice(1, -1), ...ends[1]!.toReversed()];
}

export function hull(
  sections: readonly (readonly V3[])[],
  paint: number,
  { bevel, wear, smooth }: HullShape,
): Piece {
  if (bevel <= 0) return loft(sections, paint, { smooth, caps: true, closed: true });
  const plain = sections.map((corners) => rimOf(corners, bevel, wear));
  const rims = capped(plain, bevel, wear);
  const n = rims[0]!.spots.length;
  const piece = loft(
    rims.map((rim) => rim.spots),
    paint,
    { smooth, caps: true, closed: true },
  );
  for (let i = 0; i < rims.length - 1; i++)
    for (let j = 0; j < n; j++) {
      const at = (i * n + j) * 4;
      const [low, high] = [rims[i]!.worn, rims[i + 1]!.worn];
      const next = (j + 1) % n;
      piece.ridge.splice(at, 4, low[j]!, low[next]!, high[next]!, high[j]!);
    }
  return piece;
}

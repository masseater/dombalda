import { ShapeUtils, Vector2, Vector3 } from "three";
import { Piece } from "./piece.ts";
import type { V3 } from "./piece.ts";

export type P2 = readonly [number, number];

const AXES: readonly V3[] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
const SIGNS = [-1, 1] as const;
const SQUARE = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const;

export function block(size: V3, paint: number, bevel: number, wear: number): Piece {
  const p = new Piece();
  const half = size.map((v) => v / 2) as [number, number, number];
  const k = Math.min(bevel, ...half.map((v) => v * 0.8));
  const deep = wear > 0 && Math.min(...size) > wear * 2.6 ? wear : 0;
  const rim = new Map<string, number>();
  const nameOf = (n: number, corner: readonly number[]) => [n, ...corner].join();
  for (let n = 0; n < 3; n++)
    for (const s of SIGNS) {
      const [u, v] = [(n + 1) % 3, (n + 2) % 3];
      const out = AXES[n]!.map((each) => each * s) as unknown as V3;
      const ring = (back: number, ridge: number): number[] =>
        SQUARE.map(([a, b]) => {
          const spot: [number, number, number] = [0, 0, 0];
          const corner = [0, 0, 0];
          spot[n] = half[n]! * s;
          spot[u] = (half[u]! - back) * a;
          spot[v] = (half[v]! - back) * b;
          corner[n] = s;
          corner[u] = a;
          corner[v] = b;
          const id = p.point(spot, out, paint, ridge);
          if (back === k) rim.set(nameOf(n, corner), id);
          return id;
        });
      const edge = ring(k, k > 0 ? (deep ? 1 : 0.45) : 0);
      const flat = deep ? ring(k + deep, 0) : edge;
      p.quad(flat[0]!, flat[1]!, flat[2]!, flat[3]!, out);
      if (deep)
        for (let i = 0; i < 4; i++)
          p.quad(edge[i]!, edge[(i + 1) % 4]!, flat[(i + 1) % 4]!, flat[i]!, out);
    }
  if (k <= 0) return p;
  const cornerOf = (n: number, corner: readonly number[]) => rim.get(nameOf(n, corner))!;
  for (let e = 0; e < 3; e++) {
    const [f, g] = [(e + 1) % 3, (e + 2) % 3];
    for (const a of SIGNS)
      for (const b of SIGNS) {
        const way: [number, number, number] = [0, 0, 0];
        way[f] = a;
        way[g] = b;
        const [near = [], far = []] = SIGNS.map((s) => {
          const corner = [0, 0, 0];
          corner[e] = s;
          corner[f] = a;
          corner[g] = b;
          return corner;
        });
        p.quad(cornerOf(f, near), cornerOf(f, far), cornerOf(g, far), cornerOf(g, near), way);
      }
  }
  for (const x of SIGNS)
    for (const y of SIGNS)
      for (const z of SIGNS) {
        const corner = [x, y, z];
        p.tri(cornerOf(0, corner), cornerOf(1, corner), cornerOf(2, corner), [x, y, z]);
      }
  return p;
}

const areaOf = (line: readonly P2[]) =>
  line.reduce((sum, [x, y], i) => {
    const [u, v] = line[(i + 1) % line.length]!;
    return sum + (x * v - u * y) / 2;
  }, 0);

function normalsOf(line: readonly P2[], smooth: number): [P2, P2][] {
  const n = line.length;
  const edges = line.map(([x, y], i): P2 => {
    const [u, v] = line[(i + 1) % n]!;
    const long = Math.hypot(u - x, v - y) || 1;
    return [(v - y) / long, -(u - x) / long];
  });
  const least = Math.cos((smooth * Math.PI) / 180);
  return line.map((_, i) => {
    const [a, b] = [edges[(i + n - 1) % n]!, edges[i]!];
    if (a[0] * b[0] + a[1] * b[1] < least) return [a, b];
    const mean = meanOf(a, b);
    return [mean, mean];
  });
}

function meanOf(a: P2, b: P2): P2 {
  const long = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1;
  return [(a[0] + b[0]) / long, (a[1] + b[1]) / long];
}

function inset(line: readonly P2[], by: number): P2[] {
  const n = line.length;
  return line.map(([x, y], i) => {
    const [px, py] = line[(i + n - 1) % n]!;
    const [qx, qy] = line[(i + 1) % n]!;
    const [la, lb] = [Math.hypot(x - px, y - py) || 1, Math.hypot(qx - x, qy - y) || 1];
    const a: P2 = [(y - py) / la, -(x - px) / la];
    const b: P2 = [(qy - y) / lb, -(qx - x) / lb];
    const share = Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]);
    return [x - (by * (a[0] + b[0])) / share, y - (by * (a[1] + b[1])) / share];
  });
}

const flat2 = (line: readonly P2[]) => line.map(([x, y]) => new Vector2(x, y));

export interface PrismShape {
  bevel: number;
  wear: number;
  smooth: number;
  holes: readonly (readonly P2[])[];
}

export function prism(
  outline: readonly P2[],
  depth: number,
  paint: number,
  { bevel, wear, smooth, holes }: PrismShape,
): Piece {
  const p = new Piece();
  const line = areaOf(outline) > 0 ? [...outline] : outline.toReversed();
  const gaps = holes.map((hole) => (areaOf(hole) < 0 ? [...hole] : hole.toReversed()));
  const half = depth / 2;
  const k = Math.min(bevel, half * 0.8);
  const deep = wear > 0 && depth > wear * 2.6 ? wear : 0;
  const caps = [line, ...gaps].map((loop) => (k > 0 ? inset(loop, k) : loop));
  const faces = ShapeUtils.triangulateShape(flat2(caps[0]!), caps.slice(1).map(flat2));
  const levels: P2[] = deep
    ? [
        [-half + k, 1],
        [-half + k + deep, 0],
        [half - k - deep, 0],
        [half - k, 1],
      ]
    : [
        [-half + k, 0.4],
        [half - k, 0.4],
      ];
  const lids = SIGNS.map((s) => {
    const ids = caps.flat().map(([x, y]) => p.point([x, y, half * s], [0, 0, s], paint, 0));
    for (const [a = 0, b = 0, c = 0] of faces) p.tri(ids[a]!, ids[b]!, ids[c]!, [0, 0, s]);
    return ids;
  });
  let from = 0;
  for (const loop of [line, ...gaps]) {
    const normals = normalsOf(loop, smooth);
    const n = loop.length;
    const rings = levels.map(([z, ridge]) =>
      loop.map(([x, y], i) =>
        normals[i]!.map((normal) => p.point([x, y, z], [...normal, 0], paint, ridge)),
      ),
    );
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const [nx, ny] = normals[i]![1];
      const [mx, my] = normals[j]![0];
      const out: V3 = [nx + mx, ny + my, 0];
      for (let r = 1; r < rings.length; r++) {
        const [low, high] = [rings[r - 1]!, rings[r]!];
        p.quad(low[i]![1]!, low[j]![0]!, high[j]![0]!, high[i]![1]!, out);
      }
      if (k <= 0) continue;
      SIGNS.forEach((s, end) => {
        const ring = rings[end ? rings.length - 1 : 0]!;
        const lid = lids[end]!;
        const way: V3 = [out[0], out[1], s * 1.4];
        p.quad(ring[i]![1]!, ring[j]![0]!, lid[from + j]!, lid[from + i]!, way);
      });
    }
    from += n;
  }
  return p;
}

export interface LatheShape {
  sides: number;
  smooth: number;
  arc: number;
}

export function lathe(profile: readonly P2[], paint: number, shape: LatheShape): Piece {
  const { sides, smooth, arc } = shape;
  const p = new Piece();
  const least = Math.cos((smooth * Math.PI) / 180);
  const slopes = profile.slice(1).map(([r, y], i): P2 => {
    const [pr, py] = profile[i]!;
    const long = Math.hypot(r - pr, y - py) || 1;
    return [(y - py) / long, -(r - pr) / long];
  });
  const span = (arc * Math.PI) / 180;
  const ring = (at: number, normal: P2, ridge: number): number[] =>
    Array.from({ length: sides + 1 }, (_, i) => {
      const a = (i / sides) * span;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const [r, y] = profile[at]!;
      return p.point([r * c, y, r * s], [normal[0] * c, normal[1], normal[0] * s], paint, ridge);
    });
  const soft = (a: P2 | undefined, b: P2 | undefined) =>
    a && b && a[0] * b[0] + a[1] * b[1] >= least ? meanOf(a, b) : undefined;
  slopes.forEach((own, i) => {
    const before = soft(slopes[i - 1], own);
    const after = soft(own, slopes[i + 1]);
    const low = ring(i, before ?? own, before ? 0 : 0.5);
    const high = ring(i + 1, after ?? own, after ? 0 : 0.5);
    for (let j = 0; j < sides; j++) {
      const a = ((j + 0.5) / sides) * span;
      const out: V3 = [own[0] * Math.cos(a), own[1], own[0] * Math.sin(a)];
      p.quad(low[j]!, low[j + 1]!, high[j + 1]!, high[j]!, out);
    }
  });
  if (arc >= 360) return p;
  const faces = ShapeUtils.triangulateShape(flat2(profile), []);
  for (const end of [0, span]) {
    const way = end === 0 ? -1 : 1;
    const out: V3 = [-Math.sin(end) * way, 0, Math.cos(end) * way];
    const ids = profile.map(([r, y]) =>
      p.point([r * Math.cos(end), y, r * Math.sin(end)], out, paint, 0),
    );
    for (const [a = 0, b = 0, c = 0] of faces) p.tri(ids[a]!, ids[b]!, ids[c]!, out);
  }
  return p;
}

export interface TubeShape {
  sides: number;
  caps: boolean;
}

export function tube(
  path: readonly V3[],
  radius: number | ((share: number) => number),
  paint: number,
  { sides, caps }: TubeShape,
): Piece {
  const p = new Piece();
  const spots = path.map((each) => new Vector3(...each));
  const wide = typeof radius === "number" ? () => radius : radius;
  const ways = spots.map((spot, i) => {
    const way = new Vector3();
    if (i > 0) way.add(new Vector3().subVectors(spot, spots[i - 1]!).normalize());
    if (i < spots.length - 1) way.add(new Vector3().subVectors(spots[i + 1]!, spot).normalize());
    return way.normalize();
  });
  const side = Math.abs(ways[0]!.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
  const rings = spots.map((spot, i) => {
    side.addScaledVector(ways[i]!, -side.dot(ways[i]!)).normalize();
    const other = new Vector3().crossVectors(ways[i]!, side);
    const r = wide(i / Math.max(1, spots.length - 1));
    return Array.from({ length: sides }, (_, j) => {
      const a = (j / sides) * Math.PI * 2;
      const n = new Vector3()
        .addScaledVector(side, Math.cos(a))
        .addScaledVector(other, Math.sin(a));
      return p.point(spot.clone().addScaledVector(n, r).toArray(), n.toArray(), paint, 0);
    });
  });
  for (let i = 1; i < rings.length; i++)
    for (let j = 0; j < sides; j++) {
      const next = (j + 1) % sides;
      const [a, b] = [rings[i - 1]!, rings[i]!];
      const k = a[j]! * 3;
      p.quad(a[j]!, a[next]!, b[next]!, b[j]!, [p.nor[k]!, p.nor[k + 1]!, p.nor[k + 2]!]);
    }
  if (!caps) return p;
  for (const i of [0, spots.length - 1]) {
    const out = ways[i]!.clone()
      .multiplyScalar(i ? 1 : -1)
      .toArray();
    const ids = rings[i]!.map((id) => p.point(p.spot(id), out, paint, 0.4));
    for (let j = 2; j < sides; j++) p.tri(ids[0]!, ids[j - 1]!, ids[j]!, out);
  }
  return p;
}

export interface LoftShape {
  smooth: number;
  caps: boolean;
  closed: boolean;
}

export function loft(
  sections: readonly (readonly V3[])[],
  paint: number,
  { smooth, caps, closed }: LoftShape,
): Piece {
  const p = new Piece();
  const n = sections[0]!.length;
  const spans = closed ? n : n - 1;
  const at = (i: number, j: number) => new Vector3(...sections[i]![((j % n) + n) % n]!);
  const middle = sections.map((ring) =>
    ring
      .reduce((sum, each) => sum.add(new Vector3(...each)), new Vector3())
      .multiplyScalar(1 / ring.length),
  );
  const facet = (i: number, j: number): Vector3 | null => {
    if (i < 0 || i >= sections.length - 1) return null;
    if (!closed && (j < 0 || j >= spans)) return null;
    const [a, b, c, d] = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)];
    const normal = new Vector3().crossVectors(c.clone().sub(a), d.clone().sub(b));
    const heart = middle[i]!.clone()
      .add(middle[i + 1]!)
      .multiplyScalar(0.5);
    const mid = a.add(b).add(c).add(d).multiplyScalar(0.25);
    if (normal.dot(mid.sub(heart)) < 0) normal.negate();
    return normal.normalize();
  };
  const least = Math.cos((smooth * Math.PI) / 180);
  const cornerOf = (own: Vector3, r: number, c: number): number => {
    const sum = new Vector3();
    for (const row of [r - 1, r])
      for (const column of [c - 1, c]) {
        const near = facet(row, closed ? ((column % n) + n) % n : column);
        if (near && near.dot(own) >= least) sum.add(near);
      }
    return p.point(at(r, c).toArray(), sum.normalize().toArray(), paint, 0);
  };
  for (let i = 0; i < sections.length - 1; i++)
    for (let j = 0; j < spans; j++) {
      const own = facet(i, j)!;
      const [a, b] = [cornerOf(own, i, j), cornerOf(own, i, j + 1)];
      const [c, d] = [cornerOf(own, i + 1, j + 1), cornerOf(own, i + 1, j)];
      p.quad(a, b, c, d, own.toArray());
    }
  if (!caps) return p;
  for (const i of [0, sections.length - 1]) {
    const out = middle[i]!.clone()
      .sub(middle[i ? i - 1 : 1]!)
      .normalize();
    const ids = sections[i]!.map((spot) => p.point(spot, out.toArray(), paint, 0.3));
    const v = new Vector3()
      .crossVectors(out, Math.abs(out.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0))
      .normalize();
    const u = new Vector3().crossVectors(v, out);
    const line = sections[i]!.map((spot): P2 => {
      const each = new Vector3(...spot);
      return [each.dot(u), each.dot(v)];
    });
    for (const [a = 0, b = 0, c = 0] of ShapeUtils.triangulateShape(flat2(line), []))
      p.tri(ids[a]!, ids[b]!, ids[c]!, out.toArray());
  }
  return p;
}

export function corrugated(
  wide: number,
  high: number,
  paint: number,
  period: number,
  depth: number,
  lip = 0,
): Piece {
  const p = new Piece();
  const waves = Math.max(1, Math.round(wide / period));
  const step = wide / waves;
  const line: P2[] = [[-wide / 2, 0]];
  for (let i = 0; i < waves; i++) {
    const x = -wide / 2 + i * step;
    line.push([x + step * 0.27, 0], [x + step * 0.5, -depth]);
    line.push([x + step * 0.77, -depth], [x + step, 0]);
  }
  const half = high / 2;
  const inner = lip * 2 < high ? [lip - half, half - lip] : [0];
  const rows = [-half, ...(lip > 0 ? inner : []), half];
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1]!;
    const [bx, bz] = line[i]!;
    const long = Math.hypot(bx - ax, bz - az);
    const out: V3 = [-(bz - az) / long, 0, (bx - ax) / long];
    const rungs = rows.map((y) => [
      p.point([ax, y, az], out, paint),
      p.point([bx, y, bz], out, paint),
    ]);
    for (let r = 1; r < rungs.length; r++) {
      const [low, top] = [rungs[r - 1]!, rungs[r]!];
      p.quad(low[0]!, low[1]!, top[1]!, top[0]!, out);
    }
  }
  return p;
}

import { BufferAttribute, BufferGeometry, IcosahedronGeometry } from "three/webgpu";
import type { V } from "#/render/index.ts";
import { TAU } from "#/math.ts";
import { cross as crossed, dot, sub, unit as united } from "#/vec.ts";
import type { Dice } from "./dice.ts";

export const RAW = 0;
export const FACED = 1;
export const STEEL = 2;

export interface Face {
  points: V[];
  skin: number;
}

const minus = (a: V, b: V): V => [...sub(a, b)];
const cross = (a: V, b: V): V => [...crossed(a, b)];
const unit = (a: V): V => [...united(a)];
const between = (a: V, b: V, t: number): V => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
export function broken(from: readonly Face[], way: V, depth: number): Face[] {
  const n = unit(way);
  const rim: V[] = [];
  const kept: Face[] = [];
  for (const { points, skin } of from) {
    const left: V[] = [];
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length]!;
      const [a, b] = [dot(p, n) - depth, dot(q, n) - depth];
      if (a <= 0) left.push(p);
      if (a * b < 0) {
        const cut = between(p, q, a / (a - b));
        left.push(cut);
        rim.push(cut);
      }
    });
    if (left.length > 2) kept.push({ points: left, skin });
  }
  if (rim.length < 3) return kept;
  const heart = rim.reduce<V>(
    (sum, p) => [
      sum[0] + p[0] / rim.length,
      sum[1] + p[1] / rim.length,
      sum[2] + p[2] / rim.length,
    ],
    [0, 0, 0],
  );
  const across = unit(minus(rim[0]!, heart));
  const along = cross(n, across);
  const turn = (p: V): number =>
    Math.atan2(dot(minus(p, heart), along), dot(minus(p, heart), across));
  const cap = rim
    .toSorted((p, q) => turn(p) - turn(q))
    .filter((p, i, all) => i === 0 || Math.hypot(...minus(p, all[i - 1]!)) > 1e-4);
  return [...kept, { points: cap, skin: RAW }];
}

export function chipped(from: readonly Face[], cuts: number, deep: number, dice: Dice): Face[] {
  let now = [...from];
  for (let n = 0; n < cuts; n++) {
    const way = dice.way();
    const far = Math.max(...now.flatMap(({ points }) => points.map((p) => dot(p, unit(way)))));
    now = broken(now, way, far * dice.roll(1 - deep, 1 - deep * 0.25));
  }
  return now;
}

export const faced = (from: readonly Face[]): Face[] =>
  from.map((face, i) => (i === from.length - 1 ? { ...face, skin: FACED } : face));

export function column(
  [w, d]: readonly [number, number],
  cuts: readonly number[],
  dice: Dice,
): Face[] {
  const last = cuts.length - 1;
  const rows = cuts.map((x, row): V[] => {
    const torn = row === 0 || row === last;
    const edge = (y: number, z: number): V => {
      const k = torn ? dice.roll(0.35, 0.8) : 1;
      return [x + (torn ? dice.roll(-0.2, 0.2) : dice.roll(-0.1, 0.1)), y * w * k, z * d * k];
    };
    return [
      edge(-1, -1),
      edge(-1, 0),
      edge(-1, 1),
      edge(0, 1),
      edge(1, 1),
      edge(1, 0),
      edge(1, -1),
      edge(0, -1),
    ];
  });
  const sides = rows.slice(1).flatMap((next, row) => {
    const was = rows[row]!;
    const skin = row === 0 || row === last - 1 ? RAW : FACED;
    return was.flatMap((_, i): Face[] => {
      const j = (i + 1) % was.length;
      return [
        { points: [was[i]!, next[i]!, next[j]!], skin },
        { points: [was[i]!, next[j]!, was[j]!], skin },
      ];
    });
  });
  const cap = (points: V[], x: number): Face[] =>
    points.map((p, i) => ({ points: [[x, 0, 0], p, points[(i + 1) % points.length]!], skin: RAW }));
  return [
    ...sides,
    ...cap(rows[0]!, cuts[0]! - 0.1),
    ...cap(rows[last]!.toReversed(), cuts[last]! + 0.1),
  ];
}

export function rock([w, h, d]: V, rough: number, detail: number, dice: Dice): Face[] {
  const ball = new IcosahedronGeometry(1, detail).getAttribute("position");
  const moved = new Map<string, V>();
  const corner = (i: number): V => {
    const at: V = [ball.getX(i), ball.getY(i), ball.getZ(i)];
    const key = at.map((v) => Math.round(v * 1000)).join();
    const known = moved.get(key);
    if (known) return known;
    const far = dice.roll(1 - rough, 1);
    const made: V = [at[0] * far * w, at[1] * far * h, at[2] * far * d];
    moved.set(key, made);
    return made;
  };
  return Array.from({ length: ball.count / 3 }, (_, i) => ({
    points: [corner(i * 3), corner(i * 3 + 1), corner(i * 3 + 2)],
    skin: RAW,
  }));
}

export function plate(
  [w, h, d]: V,
  sides: number,
  rough: number,
  dice: Dice,
  square = 0.7,
): Face[] {
  const rim = Array.from({ length: sides }, (_, i) => {
    const turn = ((i + dice.roll(-0.32, 0.32)) / sides) * TAU;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const far = dice.roll(1 - rough, 1) / Math.max(Math.abs(c), Math.abs(s)) ** square;
    return [c * far * w, s * far * d] as const;
  });
  const ring = (y: number, sway: number): V[] =>
    rim.map(([x, z]) => {
      const k = 1 + dice.roll(-sway, sway);
      return [x * k, y * h, z * k];
    });
  const rows = [ring(1, 0.03), ring(dice.roll(-0.4, 0.4), 0.13), ring(-1, 0.05)] as const;
  const [top, mid, foot] = rows;
  return rim.flatMap((_, i): Face[] => {
    const j = (i + 1) % sides;
    return [
      { points: [[0, h, 0], top[j]!, top[i]!], skin: FACED },
      { points: [[0, -h, 0], foot[i]!, foot[j]!], skin: RAW },
      { points: [mid[j]!, mid[i]!, top[i]!], skin: RAW },
      { points: [mid[j]!, top[i]!, top[j]!], skin: RAW },
      { points: [foot[j]!, foot[i]!, mid[i]!], skin: RAW },
      { points: [foot[j]!, mid[i]!, mid[j]!], skin: RAW },
    ];
  });
}

export function rod(path: readonly V[], thick: number): Face[] {
  const rings = path.map((p, i) => {
    const way = unit(minus(path[Math.min(path.length - 1, i + 1)]!, path[Math.max(0, i - 1)]!));
    const side = unit(cross(way, Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const top = cross(side, way);
    return [0, 1, 2].map((k): V => {
      const [c, s] = [Math.cos(k * 2.0944) * thick, Math.sin(k * 2.0944) * thick];
      return [
        p[0] + side[0] * c + top[0] * s,
        p[1] + side[1] * c + top[1] * s,
        p[2] + side[2] * c + top[2] * s,
      ];
    });
  });
  return rings.slice(1).flatMap((next, i) =>
    [0, 1, 2].map((k) => {
      const [j, was] = [(k + 1) % 3, rings[i]!];
      return { points: [was[j]!, was[k]!, next[k]!, next[j]!], skin: STEEL };
    }),
  );
}

export function geometryOf(faces: readonly Face[]): BufferGeometry {
  const place: number[] = [];
  const facing: number[] = [];
  const skins: number[] = [];
  for (const { points, skin } of faces)
    for (let i = 1; i < points.length - 1; i++) {
      const [a, b, c] = [points[0]!, points[i]!, points[i + 1]!];
      const n = unit(cross(minus(b, a), minus(c, a)));
      for (const p of [a, b, c]) {
        place.push(...p);
        facing.push(...n);
        skins.push(skin);
      }
    }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(new Float32Array(place), 3));
  shape.setAttribute("normal", new BufferAttribute(new Float32Array(facing), 3));
  shape.setAttribute("skin", new BufferAttribute(new Float32Array(skins), 1));
  return shape;
}

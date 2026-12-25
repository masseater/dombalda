import { cast, plant } from "./rays.ts";
import type { Tree } from "./rays.ts";
import type { Piece } from "./piece.ts";

const LIFT = 0.03;
const K = 67108864;
type Fan = readonly (readonly [number, number, number])[];
const fanOf = (rays: number): Fan =>
  Array.from({ length: rays }, (_, i) => {
    const u = (i + 0.5) / rays;
    const a = i * 2.399963229728653;
    const r = Math.sqrt(u);
    return [Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(1 - u)] as const;
  });

export interface Shading {
  far: number;
  least: number;
  most: number;
  step: number;
  rounds: number;
  rays: number;
}

type Look = (at: readonly number[], n: readonly number[]) => number;

function openness(
  tree: Tree,
  fan: Fan,
  at: readonly number[],
  n: readonly number[],
  far: number,
): number {
  const [nx = 0, ny = 0, nz = 1] = n;
  const s = nz >= 0 ? 1 : -1;
  const a = -1 / (s + nz);
  const b = nx * ny * a;
  const [tx, ty, tz] = [1 + s * nx * nx * a, s * b, -s * nx];
  const [ux, uy, uz] = [b, s + ny * ny * a, -ny];
  const [ox, oy, oz] = [at[0]! + nx * LIFT, at[1]! + ny * LIFT, at[2]! + nz * LIFT];
  let shut = 0;
  for (const [p, q, r] of fan) {
    const dx = tx * p + ux * q + nx * r;
    const dy = ty * p + uy * q + ny * r;
    const dz = tz * p + uz * q + nz * r;
    const t = cast(tree, ox, oy, oz, dx, dy, dz, far);
    if (t < far) shut += 1 - (t / far) ** 1.5;
  }
  return 1 - shut / fan.length;
}

function welded(pos: readonly number[]): number[] {
  const seen = new Map<string, number>();
  const ids: number[] = [];
  for (let i = 0; i < pos.length; i += 3) {
    const key = [pos[i]!, pos[i + 1]!, pos[i + 2]!].map((v) => Math.round(v * 500)).join();
    const id = seen.get(key) ?? seen.size;
    seen.set(key, id);
    ids.push(id);
  }
  return ids;
}

export function shade(piece: Piece, shading: Shading): number[] {
  const { far, least, most, step, rounds, rays } = shading;
  const { pos, nor } = piece;
  const tree = plant(Float32Array.from(pos), Uint32Array.from(piece.idx));
  const fan = fanOf(rays);
  const look: Look = (at, n) => openness(tree, fan, at, n, far);
  const three = (list: readonly number[], v: number) => [
    list[v * 3]!,
    list[v * 3 + 1]!,
    list[v * 3 + 2]!,
  ];
  const ao = piece.paint.map((_, v) => look(three(pos, v), three(nor, v)));
  const ids = welded(pos);
  let spots = ids.reduce((a, b) => Math.max(a, b), 0) + 1;
  const pairOf = (a: number, b: number) => Math.min(a, b) * K + Math.max(a, b);
  const settled = new Set<number>();
  for (let round = 0; round < rounds; round++) {
    const cuts = new Map<number, number>();
    const seen = new Map<number, number>();
    const { idx } = piece;
    for (let i = 0; i < idx.length; i++) {
      const a = idx[i]!;
      const b = idx[i - (i % 3) + ((i + 1) % 3)]!;
      const key = pairOf(a, b);
      if (settled.has(key) || seen.has(key)) continue;
      const [p, q] = [three(pos, a), three(pos, b)];
      const long = Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!, p[2]! - q[2]!);
      if (long < least) {
        settled.add(key);
        continue;
      }
      const middle = p.map((v, k) => (v + q[k]!) / 2);
      const open = look(middle, meanNormal(piece, a, b));
      seen.set(key, open);
      if (long > most || Math.abs(open - (ao[a]! + ao[b]!) / 2) > step)
        cuts.set(pairOf(ids[a]!, ids[b]!), -1);
      else settled.add(key);
    }
    if (!cuts.size) break;
    const made = new Map<number, number>();
    const middleOf = (a: number, b: number): number => {
      const place = pairOf(ids[a]!, ids[b]!);
      const known = cuts.get(place);
      if (known === undefined) return -1;
      const key = pairOf(a, b);
      const old = made.get(key);
      if (old !== undefined) return old;
      const id = between(piece, a, b);
      made.set(key, id);
      const spot = known < 0 ? spots++ : known;
      cuts.set(place, spot);
      ids.push(spot);
      ao.push(seen.get(key) ?? look(three(pos, id), three(nor, id)));
      return id;
    };
    split(piece, middleOf);
  }
  return ao;
}

function meanNormal({ nor }: Piece, a: number, b: number): number[] {
  const n = [0, 1, 2].map((k) => nor[a * 3 + k]! + nor[b * 3 + k]!);
  const long = Math.hypot(...n) || 1;
  return n.map((v) => v / long);
}

function between(piece: Piece, a: number, b: number): number {
  const half = (list: readonly number[], k: number, of: number) =>
    (list[a * of + k]! + list[b * of + k]!) / 2;
  const at = [0, 1, 2].map((k) => half(piece.pos, k, 3)) as [number, number, number];
  const n = meanNormal(piece, a, b) as [number, number, number];
  const id = piece.point(at, n, piece.paint[a]!, Math.min(piece.ridge[a]!, piece.ridge[b]!));
  piece.uv[id * 2] = half(piece.uv, 0, 2);
  piece.uv[id * 2 + 1] = half(piece.uv, 1, 2);
  piece.label[id] = piece.label[a]!;
  piece.tone[id] = piece.tone[a]!;
  piece.bone[id] = piece.bone[a]!;
  return id;
}

function split(piece: Piece, middleOf: (a: number, b: number) => number): void {
  const { idx, pos } = piece;
  const next: number[] = [];
  const apart = (a: number, b: number) =>
    (pos[a * 3]! - pos[b * 3]!) ** 2 +
    (pos[a * 3 + 1]! - pos[b * 3 + 1]!) ** 2 +
    (pos[a * 3 + 2]! - pos[b * 3 + 2]!) ** 2;
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i]!, idx[i + 1]!, idx[i + 2]!];
    const [ab, bc, ca] = [middleOf(a, b), middleOf(b, c), middleOf(c, a)];
    const count = [ab, bc, ca].filter((id) => id >= 0).length;
    if (count === 0) next.push(a, b, c);
    else if (count === 3) next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    else if (count === 1) {
      if (ab >= 0) next.push(a, ab, c, ab, b, c);
      else if (bc >= 0) next.push(b, bc, a, bc, c, a);
      else next.push(c, ca, b, ca, a, b);
    } else {
      const [p, q, r, m, w] =
        ab < 0
          ? ([c, a, b, ca, bc] as const)
          : bc < 0
            ? ([a, b, c, ab, ca] as const)
            : ([b, c, a, bc, ab] as const);
      next.push(p, m, w);
      if (apart(m, r) < apart(w, q)) next.push(m, q, r, m, r, w);
      else next.push(m, q, w, q, r, w);
    }
  }
  idx.length = 0;
  for (const id of next) idx.push(id);
}

import { Piece } from "#/forge/index.ts";
import type { V3 } from "#/forge/index.ts";
import { HIGH, WIDE } from "../container.ts";

const STEP = 0.03;
const RAD = Math.PI / 180;

export interface Dent {
  at: number;
  fold: number;
  pinch: number;
  twist: number;
  corner: number;
}

const dip = (x: number, wide: number) => Math.exp(-((x / wide) ** 2));

export const dented =
  ({ at, fold, pinch, twist, corner }: Dent) =>
  ([x, y, z]: V3): V3 => {
    const [far, up] = [x - at, y / HIGH + 0.5];
    const waist = dip(far, 0.95);
    const cave = corner * dip(far - 2.7, 1.2) * dip(z - WIDE / 2, 1) * up;
    const low = y - pinch * waist * up - cave;
    const out = z * (1 + pinch * waist * 0.28 * (1.2 - up)) - cave * 0.8;
    const sway = out + pinch * 0.14 * Math.sin(x * 2.3 + up);
    const turned = -fold * RAD * Math.tanh(far / 0.55);
    const [a, b] = [Math.cos(turned), Math.sin(turned)];
    const [alongX, alongY] = [far * a - low * b, far * b + low * a];
    const [c, d] = [Math.cos(far * twist * RAD), Math.sin(far * twist * RAD)];
    return [at + alongX, alongY * c - sway * d, alongY * d + sway * c];
  };

function halved(piece: Piece, most: number): Piece {
  const { idx } = piece;
  const old = idx.splice(0);
  const middle = (a: number, b: number): number => {
    const half = (list: readonly number[], size: number, k: number) =>
      (list[a * size + k]! + list[b * size + k]!) / 2;
    const three = (list: readonly number[]) => [0, 1, 2].map((k) => half(list, 3, k)) as unknown;
    const id = piece.point(three(piece.pos) as V3, three(piece.nor) as V3, piece.paint[a]!);
    piece.ridge[id] = half(piece.ridge, 1, 0);
    piece.label[id] = piece.label[a]!;
    piece.uv.splice(id * 2, 2, half(piece.uv, 2, 0), half(piece.uv, 2, 1));
    return id;
  };
  const cut = (a: number, b: number, c: number): void => {
    const [p, q, r] = [piece.spot(a), piece.spot(b), piece.spot(c)];
    const [ab, bc, ca] = [
      [p, q],
      [q, r],
      [r, p],
    ].map(([u, v]) => Math.hypot(u![0] - v![0], u![1] - v![1], u![2] - v![2])) as [
      number,
      number,
      number,
    ];
    const long = Math.max(ab, bc, ca);
    if (long <= most) idx.push(a, b, c);
    else if (long === ab) {
      const m = middle(a, b);
      cut(a, m, c);
      cut(m, b, c);
    } else if (long === bc) cut(b, c, a);
    else cut(c, a, b);
  };
  for (let i = 0; i < old.length; i += 3) cut(old[i]!, old[i + 1]!, old[i + 2]!);
  return piece;
}

export function crushed(whole: Piece, bend: (at: V3) => V3, most: number): Piece {
  const piece = halved(whole, most);
  const { pos, nor } = piece;
  for (let i = 0; i < piece.count; i++) {
    const at = piece.spot(i);
    const slopes = [0, 1, 2].map((axis) => {
      const [low, top] = [-STEP, STEP].map((by) =>
        bend(at.map((value, k) => (k === axis ? value + by : value)) as unknown as V3),
      ) as [V3, V3];
      return top.map((value, k) => (value - low[k]!) / STEP / 2) as unknown as V3;
    }) as [V3, V3, V3];
    const [u, v, w] = slopes;
    const cross = (p: V3, q: V3): V3 => [
      p[1] * q[2] - p[2] * q[1],
      p[2] * q[0] - p[0] * q[2],
      p[0] * q[1] - p[1] * q[0],
    ];
    const [vw, wu, uv] = [cross(v, w), cross(w, u), cross(u, v)];
    const [nx = 0, ny = 0, nz = 0] = nor.slice(i * 3, i * 3 + 3);
    const out = [0, 1, 2].map((k) => vw[k]! * nx + wu[k]! * ny + uv[k]! * nz);
    const long = Math.hypot(...out) || 1;
    bend(at).forEach((value, k) => (pos[i * 3 + k] = value));
    out.forEach((value, k) => (nor[i * 3 + k] = value / long));
  }
  return piece;
}

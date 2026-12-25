import { Matrix4, Vector3 } from "three";
import { joined, Piece } from "#/forge/index.ts";
import type { Blueprint, Kit, P2, V3 } from "#/forge/index.ts";

type Bits = readonly (Piece | null | false | undefined)[];

export const mixed = (a: V3, b: V3, s: number): V3 => [
  a[0] + (b[0] - a[0]) * s,
  a[1] + (b[1] - a[1]) * s,
  a[2] + (b[2] - a[2]) * s,
];
export const apart = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const moved = (a: V3, b: V3, by = 1): V3 => [
  a[0] + b[0] * by,
  a[1] + b[1] * by,
  a[2] + b[2] * by,
];

export const RING = [
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
] as const;

export const FACES = [
  [0, 0, 1],
  [-1, 0, 0],
  [0, 0, -1],
  [1, 0, 0],
] as const satisfies readonly V3[];

export const cornersOf =
  (levels: readonly (readonly [high: number, wide: number])[]) =>
  (level: number, corner: number): V3 => {
    const [y, wide] = levels[level]!;
    const [x, z] = RING[corner % 4]!;
    return [x * wide, y, z * wide];
  };

export function laid(piece: Piece, from: V3, to: V3, out: V3): Piece {
  const x = new Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize();
  const up = new Vector3(...out);
  const y = up.clone().addScaledVector(x, -x.dot(up));
  if (y.lengthSq() < 1e-6)
    y.set(x.y, x.z, x.x).addScaledVector(x, -x.dot(new Vector3(x.y, x.z, x.x)));
  y.normalize();
  const z = new Vector3().crossVectors(x, y);
  return piece.apply(new Matrix4().makeBasis(x, y, z).setPosition(...from));
}

export function rolled(section: readonly P2[], long: number, paint: number, ridge = 0.3): Piece {
  const p = new Piece();
  section.forEach(([y, z], n) => {
    const [v, w] = section[(n + 1) % section.length]!;
    const size = Math.hypot(v - y, w - z) || 1;
    const out: V3 = [0, (w - z) / size, -(v - y) / size];
    const [a, b, c, d] = (
      [
        [0, y, z],
        [long, y, z],
        [long, v, w],
        [0, v, w],
      ] as const
    ).map((spot) => p.point(spot, out, paint, ridge));
    p.quad(a!, b!, c!, d!, out);
  });
  return p;
}

const corner = (leg: number, hand: number): P2[] => {
  const thick = leg * 0.14;
  const line: P2[] = [
    [-leg, 0],
    [-leg, thick * hand],
    [-thick, thick * hand],
    [-thick, leg * hand],
    [0, leg * hand],
    [0, 0],
  ];
  return hand > 0 ? line.toReversed() : line;
};

const square = (wide: number, deep: number): P2[] => [
  [-deep / 2, -wide / 2],
  [deep / 2, -wide / 2],
  [deep / 2, wide / 2],
  [-deep / 2, wide / 2],
];

const wedge = (wide: number): P2[] => [
  [-wide * 0.5, -wide * 0.55],
  [wide * 0.5, 0],
  [-wide * 0.5, wide * 0.55],
];

const round = (radius: number, sides: number): P2[] =>
  Array.from({ length: sides }, (_, n): P2 => {
    const a = ((n + 0.5) / sides) * Math.PI * 2;
    return [Math.cos(a) * radius, Math.sin(a) * radius];
  });

export interface Strut {
  leg: number;
  paint: number;
  hand?: number;
}

export function strut(k: Kit, from: V3, to: V3, out: V3, { leg, paint, hand = 1 }: Strut): Piece {
  const section = k.fine ? corner(leg, hand) : wedge(leg);
  return laid(rolled(section, apart(from, to), paint), from, to, out);
}

export function beam(
  from: V3,
  to: V3,
  out: V3,
  { wide, deep = wide, paint }: { wide: number; deep?: number; paint: number },
): Piece {
  return laid(rolled(square(wide, deep), apart(from, to), paint), from, to, out);
}

export function pipe(from: V3, to: V3, radius: number, paint: number, sides = 6): Piece {
  return laid(rolled(round(radius, sides), apart(from, to), paint, 0), from, to, [0.3, 0.9, 0.2]);
}

export function strap(from: V3, to: V3, out: V3, wide: number, paint: number): Piece {
  const p = new Piece();
  const long = apart(from, to);
  for (const s of [1, -1]) {
    const way: V3 = [0, s, 0];
    const [a, b, c, d] = (
      [
        [0, s * 0.015, -wide / 2],
        [long, s * 0.015, -wide / 2],
        [long, s * 0.015, wide / 2],
        [0, s * 0.015, wide / 2],
      ] as const
    ).map((spot) => p.point(spot, way, paint));
    p.quad(a!, b!, c!, d!, way);
  }
  return laid(p, from, to, out);
}

export interface Laced {
  wide: number;
  narrow?: number;
  leg: number;
  lace: number;
  steps: number;
  paint: number;
}

export function column(k: Kit, from: V3, to: V3, laced: Laced): Piece {
  const { wide, narrow = wide, leg, lace, steps, paint } = laced;
  if (!k.fine) return beam(from, to, [1, 0, 0], { wide: (wide + narrow) * 0.43, paint });
  const all = new Piece();
  const at = (s: number, x: number, z: number): V3 => {
    const [a, b, c] = mixed(from, to, s);
    const h = (wide + (narrow - wide) * s) / 2;
    return [a + x * h, b, c + z * h];
  };
  for (const [x, z] of RING)
    all.add(strut(k, at(0, x, z), at(1, x, z), [x, 0, 0], { leg, paint, hand: x * z }));
  RING.forEach(([x, z], n) => {
    const [u, w] = RING[(n + 1) % 4]!;
    const out: V3 = [x + u, 0, z + w];
    for (let i = 0; i < steps; i++) {
      const [a, b] = [(i + 0.04) / steps, (i + 0.96) / steps];
      const [p, q] = (i + n) % 2 ? [at(a, u, w), at(b, x, z)] : [at(a, x, z), at(b, u, w)];
      all.add(strap(p, q, out, lace, paint));
    }
    for (const s of [0.015, 0.985]) all.add(strap(at(s, x, z), at(s, u, w), out, leg * 1.7, paint));
  });
  return all;
}

export function girder(k: Kit, from: V3, to: V3, out: V3, laced: Laced): Piece {
  const { wide, leg, lace, steps, paint } = laced;
  if (!k.fine) return beam(from, to, out, { wide: wide * 0.5, deep: leg, paint });
  const way = new Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize();
  const side = new Vector3().crossVectors(way, new Vector3(...out)).normalize();
  const at = (s: number, by: number): V3 =>
    moved(mixed(from, to, s), side.toArray(), (by * wide) / 2);
  const all = joined(
    strut(k, at(0, 1), at(1, 1), out, { leg, paint, hand: -1 }),
    strut(k, at(0, -1), at(1, -1), out, { leg, paint, hand: 1 }),
  );
  for (let i = 0; i < steps; i++) {
    const s = i % 2 ? 1 : -1;
    all.add(strap(at(i / steps, s), at((i + 1) / steps, -s), out, lace, paint));
  }
  return all;
}

export function gusset(at: V3, out: V3, up: V3, size: P2, paint: number): Piece {
  const [a, b] = [size[0] / 2, size[1] / 2];
  const c = Math.min(...size) * 0.24;
  const line: P2[] = [
    [-a, -b + c],
    [-a + c, -b],
    [a - c, -b],
    [a, -b + c],
    [a, b - c],
    [a - c, b],
    [-a + c, b],
    [-a, b - c],
  ];
  const p = new Piece();
  for (const s of [1, -1]) {
    const way: V3 = [0, s, 0];
    const ids = line.map(([u, v]) => p.point([v, s * 0.03, u], way, paint, 0.2));
    for (let n = 2; n < ids.length; n++) p.tri(ids[0]!, ids[n - 1]!, ids[n]!, way);
  }
  return laid(p, at, moved(at, up), out);
}

export class Frame {
  readonly plan: Blueprint;
  #ghosts = 0;

  constructor(plan: Blueprint) {
    this.plan = plan;
  }

  bar(name: string, from: V3, to: V3, ...bits: Bits): void {
    this.plan.joint(name, "root", from);
    this.plan.spot(name, name, moved(to, from, -1));
    this.dress(name, ...bits);
  }

  dress(name: string, ...bits: Bits): void {
    const { at } = this.plan.joints.find((joint) => joint.name === name)!;
    this.plan.put(name, ...bits.map((bit) => bit && bit.copy().at(-at[0], -at[1], -at[2])));
  }

  rides(name: string, [a, b, c]: readonly [V3, V3, V3], ...bits: Bits): void {
    this.bar(name, a, b, ...bits);
    const { lo, hi } = joined(...bits).bounds();
    this.plan.spot(name + "^", name, moved(c, a, -1));
    this.plan.spot(name + "<", name, moved(lo, a, -1));
    this.plan.spot(name + ">", name, moved(hi, a, -1));
  }

  ghost(from: V3, to: V3): void {
    const name = `~${this.#ghosts++}`;
    this.plan.spot(name + "<", "root", from).spot(name + ">", "root", to);
  }
}

import { cos, dot, hash, ivec2, mix, sin, uint, vec2 } from "three/tsl";
import type { Node } from "three/webgpu";
import { TAU } from "#/math.ts";
import { f1, f2, type F1, type F2 } from "#/render/index.ts";

export type Cell = Node<"ivec2">;
export interface Lattice {
  n: number;
  salt: number;
}
export interface Wave extends Lattice {
  times: number;
  share: number;
}
export type Drift = readonly Wave[];
export type Dice = (l: Lattice, cell: Cell) => F2;

const WIDEST = 100;

export const drift = (first: number, octaves: number, salt: number, fade = 0.5): Drift => {
  const shares = Array.from({ length: octaves }, (_, k) => fade ** k);
  const whole = shares.reduce((a, b) => a + b);
  return shares.map((w, k) => {
    let n = first << k,
      times = 1;
    for (; n > WIDEST; n /= 2) times *= 2;
    return { n, times, salt: salt + k * 5, share: w / whole };
  });
};

export const seedOf = ({ salt }: Lattice, k = 0): number => (salt + k) * 7919 + 3;

export const rolled: Dice = (l, cell) => {
  const turn = hash(uint(cell.y.mul(l.n).add(cell.x).add(seedOf(l))))
    .mul(TAU)
    .toVar();
  return f2(vec2(cos(turn), sin(turn)));
};

const wave = (at: F2, w: Wave, slope: Dice): F1 => {
  const p = f2((w.times > 1 ? at.mul(w.times).fract() : at).mul(w.n)).toVar();
  const f = f2(p.fract()).toVar();
  const u = f2(
    f
      .mul(f)
      .mul(f)
      .mul(f.mul(f.mul(6).sub(15)).add(10)),
  ).toVar();
  const cell = ivec2(p).toVar();
  const corner = (x: number, y: number): F1 =>
    f1(dot(slope(w, cell.add(ivec2(x, y)) as unknown as Cell), f.sub(vec2(x, y))));
  return f1(
    mix(mix(corner(0, 0), corner(1, 0), u.x), mix(corner(0, 1), corner(1, 1), u.x), u.y).mul(1.42),
  );
};

export const swell = (at: F2, d: Drift, slope: Dice): F1 =>
  f1(
    d.map((w) => wave(at, w, slope).mul(w.share)).reduce((a, b) => a.add(b) as never),
  ).toVar() as F1;

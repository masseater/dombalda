import { Blueprint, joined, mixed, Piece } from "#/forge/index.ts";
import type { Draft, Kit, V3 } from "#/forge/index.ts";
import { pipe } from "./gear/steel.ts";

interface Clump {
  at: V3;
  size: V3;
}

const CLUMPS: readonly Clump[] = [
  { at: [0.1, 5.1, 0.2], size: [1.9, 1.5, 1.8] },
  { at: [1.25, 4.2, -0.5], size: [1.3, 1.05, 1.25] },
  { at: [-1.2, 4.45, 0.55], size: [1.35, 1.1, 1.3] },
  { at: [0.2, 4.1, 1.35], size: [1.15, 0.9, 1.1] },
  { at: [-0.35, 4.3, -1.3], size: [1.2, 1, 1.15] },
  { at: [-0.1, 6.55, -0.1], size: [1.35, 1.25, 1.3] },
  { at: [0.75, 5.9, 0.75], size: [1, 0.85, 0.95] },
  { at: [-0.8, 5.75, -0.7], size: [1, 0.9, 1] },
];
const GOLDEN = 2.399963;

const spread = (n: number, count: number): V3 => {
  const y = 1 - ((n + 0.5) / count) * 1.72;
  const flat = Math.sqrt(Math.max(0, 1 - y * y));
  return [Math.cos(n * GOLDEN) * flat, y, Math.sin(n * GOLDEN) * flat];
};

const rough = (n: number, by: number): number =>
  ((Math.sin(n * 12.9898 + by) * 43758.5453) % 1) * 1;

function leaf(at: V3, out: V3, size: number, spin: number, paint: number): Piece {
  const p = new Piece();
  const [x, y, z] = out;
  const flat = Math.hypot(x, z) || 1;
  const side: V3 = [-z / flat, 0, x / flat];
  const up: V3 = [y * side[2] - z * side[1], z * side[0] - x * side[2], x * side[1] - y * side[0]];
  const [c, s] = [Math.cos(spin) * size, Math.sin(spin) * size];
  const corner = (a: number, b: number): number => {
    const [u, v] = [a * c - b * s, a * s + b * c];
    const spot = [0, 1, 2].map((j) => at[j]! + side[j]! * u + up[j]! * v) as unknown as V3;
    return p.point(spot, out, paint, 0);
  };
  const ids = [corner(-0.5, -0.62), corner(0.55, -0.4), corner(0.42, 0.6), corner(-0.6, 0.38)];
  return p.quad(ids[0]!, ids[1]!, ids[2]!, ids[3]!, out);
}

function crown(k: Kit, { at, size }: Clump, turn: number, tones: readonly number[]): Piece {
  const all = new Piece();
  const count = k.fine ? Math.round(52 * size[0] * size[1]) : 9;
  for (let n = 0; n < count; n++) {
    const way = spread(n, count);
    const [a, b, c] = [rough(n + turn, 1), rough(n + turn, 2.7), rough(n + turn, 5.1)];
    const deep = 0.9 + a * 0.16;
    const spot = at.map((each, j) => each + way[j]! * size[j]! * deep) as unknown as V3;
    const lean: V3 = [way[0] + b * 0.5, way[1] + 0.25 + a * 0.35, way[2] + c * 0.5];
    const long = Math.hypot(...lean);
    const out = lean.map((each) => each / long) as unknown as V3;
    const low = (way[1] + 1) / 2;
    const tone = tones[Math.min(tones.length - 1, Math.max(0, Math.round(low * 2 + c)))]!;
    all.add(leaf(spot, out, (k.fine ? 0.47 : 1.7) * (1 + b * 0.35), a * 6, tone));
  }
  return all;
}

function heart(k: Kit, { at, size }: Clump, paint: number): Piece {
  const ring = (y: number, wide: number): V3[] =>
    Array.from({ length: k.fine ? 7 : 5 }, (_, n) => {
      const turn = (n / (k.fine ? 7 : 5)) * Math.PI * 2;
      return [
        at[0] + Math.cos(turn) * size[0] * wide,
        at[1] + y * size[1],
        at[2] + Math.sin(turn) * size[2] * wide,
      ];
    });
  return k.loft([ring(-0.62, 0.3), ring(-0.1, 0.8), ring(0.42, 0.66), ring(0.78, 0.16)], paint, {
    smooth: 80,
  });
}

const draft: Draft = (k) => {
  const b = new Blueprint("tree", k);
  b.wear = 0;
  b.shading = { rounds: 0, far: 1.4, rays: 22 };
  const bark = k.paint({ color: 0x5f5244, rough: 0.95 });
  const deep = k.paint({ color: 0x1f2b14, rough: 0.95 });
  const tones = [0x35491f, 0x4b6229, 0x6a7f35].map((color) => k.paint({ color, rough: 0.72 }));
  const stone = k.paint({ color: 0x9c978b, rough: 0.9 });
  const soil = k.paint({ color: 0x3f3529, rough: 1 });
  const fork: V3 = [0.03, 2.75, 0.02];
  const limbs = CLUMPS.slice(0, k.fine ? 6 : 3).map(({ at }) =>
    k.tube([fork, mixed(fork, at, 0.55), at], (s) => 0.1 - s * 0.07, bark, { sides: 5 }),
  );
  const kerb = (x: number, z: number, wide: number, deepness: number) =>
    k.block(wide, 0.12, deepness, stone, 0, 0).at(x, 0.05, z);
  b.put(
    "root",
    joined(
      kerb(0.62, 0, 0.1, 1.34),
      kerb(-0.62, 0, 0.1, 1.34),
      kerb(0, 0.62, 1.14, 0.1),
      kerb(0, -0.62, 1.14, 0.1),
      k.block(1.14, 0.06, 1.14, soil, 0, 0).at(0, 0.03, 0),
    ),
  );
  b.joint("top", "root", [0, 0.1, 0]);
  b.put(
    "top",
    joined(
      k.tube([[0, 0, 0], [0.04, 1.4, -0.02], fork], (s) => 0.19 - s * 0.07, bark, { sides: 7 }),
      ...limbs,
      ...CLUMPS.map((each) => heart(k, each, deep)),
      ...CLUMPS.map((each, n) => crown(k, each, n * 17, tones)),
      ...(k.fine
        ? [
            pipe([0.42, 0, 0.42], [0.42, 1.55, 0.42], 0.035, soil, 5),
            pipe([-0.42, 0, -0.42], [-0.42, 1.55, -0.42], 0.035, soil, 5),
            pipe([0.5, 1.4, 0.5], [-0.5, 1.4, -0.5], 0.03, soil, 5),
          ]
        : []),
    ).at(0, -0.1, 0),
  );
  return b;
};

export default draft;

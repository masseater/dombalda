import { clamp, mix, TAU } from "#/math.ts";
import { Mesh } from "three/webgpu";
import { coated, mixPaint, paintOf } from "#/gloss/index.ts";
import { joined, mottle, painted, shapeOf, skin, strand, vein } from "#/mold/index.ts";
import type { Cast, Coat, Point } from "#/mold/index.ts";
import type { Arena } from "#/rules/index.ts";

interface Slab {
  high: number;
  edge: (turn: number) => number;
  lift?: (x: number, z: number, share: number) => number;
  coat: (x: number, z: number, share: number, wall: number) => Coat;
  across?: number;
  along?: number;
}

function slab(slab: Slab): Cast {
  const { high, edge, lift = () => 0, coat, across = 96, along = 44 } = slab;
  const spread = (u: number, v: number): [number, number, number, number] => {
    const turn = -u * TAU;
    const wall = clamp((0.2 - v) / 0.2, 0, 1);
    const share = 1 - clamp((v - 0.2) / 0.8, 0, 1);
    const far = edge(turn) * share;
    return [Math.cos(turn) * far, Math.sin(turn) * far, share, wall];
  };
  return skin({
    across,
    along,
    loop: true,
    shape: (u, v) => {
      const [x, z, share, wall] = spread(u, v);
      const round = Math.sqrt(clamp((1 - share) * 9, 0, 1)) * 0.24;
      return [x, high - 0.24 + round - wall * (high + 2) + lift(x, z, share) * (1 - wall), z];
    },
    coat: (u, v) => coat(...spread(u, v)),
  });
}

function lotus(r: number): Cast {
  const holes: Point[] = [[0, 0, 0.36]];
  for (let at = 0; at < 9; at++) {
    const turn = (at / 9) * TAU + 0.2;
    holes.push([Math.cos(turn) * r * 0.58, Math.sin(turn) * r * 0.58, 0.44 + (at % 2) * 0.08]);
  }
  const hole = (x: number, z: number) =>
    Math.max(
      ...holes.map(([hx, hz, wide]) => clamp((wide - Math.hypot(x - hx, z - hz)) * 6, 0, 1)),
    );
  return slab({
    high: 1.7,
    edge: (turn) => r * (1 + Math.cos((turn - 0.2) * 9) * 0.035),
    lift: (x, z) => -hole(x, z) * 1.5,
    coat: (x, z, share, wall) => {
      const deep = hole(x, z);
      const rim = clamp((share - 0.93) * 16, 0, 1);
      const ray = vein(Math.atan2(z, x) * 7, Math.hypot(x, z) * 0.6) ** 6 * 0.4;
      const face = mixPaint(paintOf(0xf7ecd0), paintOf(0xd6b27c), ray + rim * 0.5);
      return painted(
        mixPaint(mixPaint(face, paintOf(0x7d5230), deep), paintOf(0xb07a4a), wall * 0.7),
        mix(1.2, 0.5, deep),
      );
    },
    across: 120,
    along: 56,
  });
}

function daikon(r: number): Cast {
  const cut = (x: number, z: number, share: number) =>
    share > 0.86 ? 0 : Math.max(Math.exp(-((x / 0.13) ** 2)), Math.exp(-((z / 0.13) ** 2)));
  return slab({
    high: 1.9,
    edge: () => r,
    lift: (x, z, share) => -cut(x, z, share) * 0.34,
    coat: (x, z, share, wall) => {
      const turn = Math.atan2(z, x);
      const ring = Math.exp(-(((share - 0.88) / 0.02) ** 2)) * 0.5;
      const ray = vein(turn * 9, share * 3) ** 5 * 0.3 * share;
      const soak = clamp(share * 0.4 + mottle(x, z, 4) * 0.25 - 0.1, 0, 1);
      const face = mixPaint(paintOf(0xf6e9c6), paintOf(0xd09a4e), ring + ray + soak);
      const deep = cut(x, z, share) * 0.6;
      return painted(
        mixPaint(mixPaint(face, paintOf(0x9a6528), deep), paintOf(0xc28a42), wall),
        1.3,
      );
    },
    across: 90,
    along: 50,
  });
}

function konjac(r: number): Cast {
  const score = (x: number, z: number) => {
    const line = (value: number) => {
      const off = ((((value / 1.05) % 1) + 1.5) % 1) - 0.5;
      return Math.exp(-(off * off) / 0.012);
    };
    return Math.max(line(x + z * 0.4), line(z - x * 0.4));
  };
  return slab({
    high: 1.5,
    edge: (turn) => r * (1.02 + Math.cos(turn * 3) * 0.17 - Math.cos(turn * 6) * 0.05),
    lift: (x, z, share) => -score(x, z) * 0.2 * clamp((0.93 - share) * 9, 0, 1),
    coat: (x, z, share, wall) => {
      const speck = mottle(x * 6, z * 6, wall * 9) > 0.73 ? 0.75 : 0;
      const face = mixPaint(paintOf(0xa79f8f), paintOf(0x827a6d), mottle(x * 1.2, z * 1.2, 8));
      const dent = score(x, z) * clamp((0.93 - share) * 9, 0, 1) * 0.3;
      return painted(mixPaint(face, paintOf(0x3a3630), Math.max(speck, dent)), 1.5);
    },
    across: 110,
    along: 56,
  });
}

function carrot(r: number): Cast {
  const petal = (turn: number) => ((((turn / TAU) * 5) % 1) + 1) % 1;
  return slab({
    high: 1.35,
    edge: (turn) => r * (0.96 + Math.abs(Math.sin((turn * 5) / 2)) ** 0.6 * 0.16),
    lift: (x, z, share) => petal(Math.atan2(z, x)) * 0.55 * clamp(share * 1.4, 0, 1),
    coat: (x, z, share, wall) => {
      const heart = clamp((0.2 - share) * 14, 0, 1);
      const side = petal(Math.atan2(z, x));
      const face = mixPaint(paintOf(0xe06a1e), paintOf(0xf59a3c), side * 0.7 + heart);
      return painted(mixPaint(face, paintOf(0xb8480f), wall * 0.6), 1.4);
    },
    across: 120,
    along: 36,
  });
}

function kelp(r: number): Cast {
  const roll = slab({
    high: 1.9,
    edge: () => r,
    lift: (x, z, share) => Math.sin(share * 24 - Math.atan2(z, x)) * 0.09,
    coat: (x, z, share, wall) => {
      const curl = Math.sin(share * 24 - Math.atan2(z, x)) > 0.35 ? 1 : 0;
      const face = mixPaint(paintOf(0x2c3a1e), paintOf(0x6d7a3a), curl * 0.7);
      return painted(mixPaint(face, paintOf(0x24301a), wall), 1.5);
    },
    across: 90,
    along: 60,
  });
  const cord = strand(
    Array.from({ length: 25 }, (_, at) => {
      const turn = (at / 24) * TAU;
      return [Math.cos(turn) * (r + 0.04), 0.85, Math.sin(turn) * (r + 0.04)];
    }),
    (_, angle) => 0.2 + Math.abs(Math.cos(angle)) * 0.16,
    () => painted(paintOf(0xe6c98c), 1),
    8,
    72,
  );
  return joined([roll, cord]);
}

const LAID = [lotus, konjac, carrot, daikon, kelp] as const;

export function rocks(arena: Arena): Mesh[] {
  const half = arena.rocks.length / 2;
  return arena.rocks.map(({ x, z, r }, at) => {
    const kind = at % half;
    const mesh = new Mesh(
      shapeOf(`rock/${kind}`, () => LAID[kind % LAID.length]!(r)),
      coated(),
    );
    mesh.position.set(x, 0, z);
    mesh.rotation.y = at < half ? 0.4 : 0.4 + Math.PI;
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    return mesh;
  });
}

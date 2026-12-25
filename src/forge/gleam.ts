import { cast, plant } from "./rays.ts";
import type { Paint } from "./kit.ts";
import type { Piece, V3 } from "./piece.ts";

const BRIGHT = 1;
const SPECK = 0.012;
const CELL = 0.8;
const REACH = 13;
const LIFT = 0.05;
const SOFT = 0.35;
const FULL = 1.1;
const STEPS = 15;

interface Source {
  at: V3;
  way: V3;
  power: number;
  beam: number;
  own: boolean;
}

interface Pool {
  at: [number, number, number];
  way: [number, number, number];
  area: number;
  paint: Paint;
}

function facing(piece: Piece, i: number): { mid: V3; out: V3; area: number } {
  const [a, b, c] = [0, 1, 2].map((k) => piece.spot(piece.idx[i + k]!)) as [V3, V3, V3];
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const long = Math.hypot(...n) || 1;
  return {
    mid: [0, 1, 2].map((k) => (a[k]! + b[k]! + c[k]!) / 3) as unknown as V3,
    out: n.map((v) => v / long) as unknown as V3,
    area: long / 2,
  };
}

function sourcesOf(piece: Piece, paints: readonly Paint[]): Source[] {
  const pools = new Map<string, Pool>();
  for (let i = 0; i < piece.idx.length; i += 3) {
    const id = piece.idx[i]!;
    const paint = paints[piece.paint[id]!]!;
    if ((paint.glow ?? 0) < BRIGHT) continue;
    const { mid, out, area } = facing(piece, i);
    const key = [piece.bone[id], piece.paint[id], ...mid.map((v) => Math.round(v / CELL))].join();
    const pool = pools.get(key) ?? { at: [0, 0, 0], way: [0, 0, 0], area: 0, paint };
    for (const k of [0, 1, 2]) {
      pool.at[k]! += mid[k]! * area;
      pool.way[k]! += out[k]! * area;
    }
    pool.area += area;
    pools.set(key, pool);
  }
  return [...pools.values()].flatMap(({ at, way, area, paint }) => {
    const front = Math.hypot(...way);
    if (front < SPECK) return [];
    const out = way.map((v) => v / front) as unknown as V3;
    return {
      at: at.map((v, k) => v / area + out[k]! * LIFT) as unknown as V3,
      way: out,
      power: front * (paint.glow ?? 0) * (1 + (paint.beam ?? 0)) ** 2,
      beam: 1 + (paint.beam ?? 0),
      own: paint.team === "lamp",
    };
  });
}

const level = (light: number) => Math.round(Math.sqrt(1 - Math.exp(-light * FULL)) * STEPS);

export function gleam(piece: Piece, paints: readonly Paint[]): number[] {
  const tree = plant(Float32Array.from(piece.pos), Uint32Array.from(piece.idx));
  const sources = sourcesOf(piece, paints);
  return piece.paint.map((paint, v) => {
    if ((paints[paint]!.glow ?? 0) >= BRIGHT) return 0;
    const [x, y, z] = piece.spot(v);
    const [nx, ny, nz] = [piece.nor[v * 3]!, piece.nor[v * 3 + 1]!, piece.nor[v * 3 + 2]!];
    const [ox, oy, oz] = [x + nx * LIFT, y + ny * LIFT, z + nz * LIFT];
    let [plain, own] = [0, 0];
    for (const source of sources) {
      const [dx, dy, dz] = [source.at[0] - ox, source.at[1] - oy, source.at[2] - oz];
      const far = Math.hypot(dx, dy, dz);
      if (far > REACH || far < 1e-6) continue;
      const [ux, uy, uz] = [dx / far, dy / far, dz / far];
      const turned = ux * nx + uy * ny + uz * nz;
      const ahead = -(ux * source.way[0] + uy * source.way[1] + uz * source.way[2]);
      if (turned <= 0.01 || ahead <= 0.01) continue;
      const fade = (1 - (far / REACH) ** 2) ** 2;
      const light = (source.power * ahead ** source.beam * turned * fade) / (far * far + SOFT);
      if (light < 0.002 || cast(tree, ox, oy, oz, ux, uy, uz, far) < far) continue;
      if (source.own) own += light;
      else plain += light;
    }
    return level(plain) * (STEPS + 1) + level(own);
  });
}

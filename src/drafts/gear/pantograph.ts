import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import { railPaints } from "./rail-paints.ts";

export interface Horn {
  knee: V3;
  tip: V3;
  half: number;
  broken?: boolean;
}

const away = (from: V3, to: V3): V3 => [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
const HIP: V3 = [0.5, 0.52, 0];

export function hornBase(k: Kit): Piece {
  const p = railPaints(k);
  const post: P2[] = [[0.1, 0]];
  for (let n = 0; n < 3; n++) post.push([0.17, 0.05 + n * 0.1], [0.09, 0.1 + n * 0.1]);
  post.push([0.08, 0.36], [0, 0.36]);
  const spots = [-0.8, 0.8].flatMap((x) => [-0.62, 0.62].map((z): V3 => [x, 0, z]));
  const feet = spots.map((at) => k.turn(post, p.insulator, { sides: 10, smooth: 8 }).at(...at));
  const rails = [-0.62, 0.62].map((z) => k.rod([-1, 0.42, z], [1, 0.42, z], 0.07, p.frame, 6));
  const beams = [-0.8, 0.5, 0.8].map((x) =>
    k.rod([x, 0.42, -0.72], [x, 0.42, 0.72], 0.07, p.frame, 6),
  );
  return joined(
    ...(k.fine ? feet : []),
    ...rails,
    ...beams,
    k.rod([HIP[0], HIP[1], -0.4], [HIP[0], HIP[1], 0.4], 0.12, p.iron, 8),
    k.fine && k.rod([-0.6, 0.5, 0.2], [0.35, 0.62, 0.2], 0.06, p.tread, 6),
    k.fine && k.rod([-0.6, 0.5, -0.2], [0.35, 0.62, -0.2], 0.06, p.mark, 6),
  );
}

export function hornLower(k: Kit, { knee }: Horn): Piece {
  const p = railPaints(k);
  const to = away(HIP, knee);
  const taper = (s: number) => 0.15 - s * 0.045;
  return joined(
    k.tube([[0, 0, 0], to], taper, p.frame, { sides: 8 }),
    k.rod([-0.34, -0.12, 0.16], [to[0] - 0.12, to[1] - 0.16, 0.16], 0.045, p.tread, 6),
    k.rod([to[0], to[1], -0.24], [to[0], to[1], 0.24], 0.12, p.iron, 8),
    k.fine && k.block(0.5, 0.2, 0.3, p.iron, 0.03).at(0, 0, 0),
  );
}

export function hornUpper(k: Kit, { knee, tip }: Horn): Piece {
  const p = railPaints(k);
  const to = away(knee, tip);
  const arms = [-1, 1].map((s) =>
    k.tube(
      [
        [0, 0, s * 0.12],
        [to[0] * 0.5, to[1] * 0.5, s * 0.3],
        [to[0], to[1], s * 0.42],
      ],
      0.07,
      p.frame,
      { sides: 6 },
    ),
  );
  const cross = k.rod(
    [to[0] * 0.55, to[1] * 0.55, -0.32],
    [to[0] * 0.55, to[1] * 0.55, 0.32],
    0.045,
    p.frame,
    5,
  );
  return joined(
    ...arms,
    k.fine && cross,
    k.fine && k.rod([-0.22, 0.12, 0], [to[0] - 0.2, to[1] + 0.05, 0], 0.03, p.tread, 5),
  );
}

export function hornBow(k: Kit, { half, broken = false }: Horn): Piece {
  const p = railPaints(k);
  const curl = (s: number): V3[] => [
    [0, 0.12, s * half * 0.5],
    [0, 0.13, s * half * 0.78],
    [0, 0.02, s * half * 0.98],
    [0, -0.28, s * half * 1.12],
    [0, -0.62, s * half * 1.16],
  ];
  const strip = (x: number, s: number) =>
    k.block(0.16, 0.07, half * 0.62, p.copper, 0.02, 0).at(x, 0.2, s * half * 0.31);
  const own = (s: number) =>
    joined(
      k.tube(
        curl(s).map(([, y, z]): V3 => [-0.24, y, z]),
        0.055,
        p.frame,
        { sides: 6 },
      ),
      k.tube(
        curl(s).map(([, y, z]): V3 => [0.24, y, z]),
        0.055,
        p.frame,
        { sides: 6 },
      ),
      strip(-0.24, s),
      strip(0.24, s),
      k.block(0.5, 0.1, 0.1, p.frame, 0, 0).at(0, 0.12, s * half * 0.5),
    );
  const snapped = joined(
    strip(-0.24, -1),
    k.tube(
      [
        [-0.24, 0.12, -half * 0.5],
        [-0.3, 0.3, -half * 0.72],
        [-0.42, 0.72, -half * 0.8],
      ],
      0.05,
      p.torn,
      { sides: 5 },
    ),
  );
  return joined(
    own(1),
    broken ? snapped : own(-1),
    k.rod([0, 0, -0.5], [0, 0, 0.5], 0.06, p.iron, 6),
    k.block(0.56, 0.08, 0.2, p.frame, 0, 0).at(0, 0.08, 0.36),
    k.block(0.56, 0.08, 0.2, p.frame, 0, 0).at(0, 0.08, -0.36),
  );
}

export const HORN_HIP = HIP;

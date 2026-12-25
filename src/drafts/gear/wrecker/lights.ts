import { joined } from "#/forge/index.ts";
import type { Kit, Piece, V3 } from "#/forge/index.ts";
import type { Paints } from "./paints.ts";
import { SIDES } from "./parts.ts";

interface Flood {
  from: V3;
  at: V3;
  to: V3;
  size?: number;
  twin?: boolean;
}

const FLOODS = {
  ballast: [
    { from: [-8.6, 15.0, 4.6], at: [-10.5, 15.7, 4.6], to: [-8.7, 13.3, 4.6], twin: true },
    {
      from: [-5.6, 12.5, 5.2],
      at: [-6.2, 11.75, 5.2],
      to: [-0.4, 3.2, 6.0],
      size: 1.15,
      twin: true,
    },
  ],
  torso: [
    { from: [-4.2, 18.2, 2.1], at: [-4.6, 20.8, 2.2], to: [3.2, 21.4, 1.0], size: 1.2, twin: true },
    { from: [-6.8, 18.2, 0], at: [-7.7, 20.1, 0], to: [-16.4, 17.4, 0], size: 1.25 },
    { from: [4.4, 11.2, 3.0], at: [4.9, 10.2, 3.1], to: [3.4, 1.2, 6.0], size: 1.15, twin: true },
  ],
  nape: [{ from: [5.0, 22.2, 0], at: [4.7, 24.1, 0], to: [11.5, 23.4, 0] }],
} as const satisfies Record<string, readonly Flood[]>;

function flood(k: Kit, p: Paints, { from, at, to, size = 1 }: Flood): Piece {
  const lens = k.panel(0.8, 0.52, p.work).turn(0, 90, 0).at(0.19, 0, 0);
  if (!k.fine) return lens.grow(size).aim(at, to);
  const head = joined(
    lens,
    k.block(0.36, 0.68, 0.98, p.frame, 0, 0),
    k.block(0.42, 0.05, 1.02, p.frame, 0, 0).at(0.35, 0.36, 0),
  );
  return joined(k.bar(from, at, 0.22, 0.22, p.frame), head.grow(size).aim(at, to));
}

export function floods(k: Kit, p: Paints, bone: keyof typeof FLOODS): Piece {
  return joined(
    ...FLOODS[bone].flatMap((each: Flood) => {
      const one = flood(k, p, each);
      return each.twin ? SIDES.map((s) => (s > 0 ? one : one.copy().flip("z"))) : one;
    }),
  );
}

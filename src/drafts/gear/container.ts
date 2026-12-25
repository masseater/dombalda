import { joined } from "#/forge/index.ts";
import type { Kit, Piece } from "#/forge/index.ts";
import type { Mark } from "#/label/index.ts";

export const HIGH = 2.59;
export const WIDE = 2.44;
export const LONG = { twenty: 6.06, forty: 12.19 } as const;

export interface Box {
  long: number;
  paint: number;
  marks?: readonly Mark[];
  door?: boolean;
}

export function container(k: Kit, { long, paint, marks, door = true }: Box): Piece {
  const steel = k.paint({ color: 0x3a3a3c, rough: 0.6, metal: 0.55 });
  const [x, y, z] = [long / 2, HIGH / 2, WIDE / 2];
  const both = [-1, 1];
  const frame = joined(
    ...both.flatMap((s) => [
      k.block(long - 0.3, 0.16, 0.14, paint, 0.03).at(0, y - 0.08, s * (z - 0.07)),
      k.block(long - 0.3, 0.2, 0.14, paint, 0.03).at(0, -y + 0.1, s * (z - 0.07)),
      k.block(0.14, 0.16, WIDE - 0.3, paint, 0.03).at(s * (x - 0.07), y - 0.08, 0),
      k.block(0.14, 0.2, WIDE - 0.3, paint, 0.03).at(s * (x - 0.07), -y + 0.1, 0),
      ...both.flatMap((e) => [
        k.block(0.17, HIGH - 0.24, 0.17, paint, 0.03).at(e * (x - 0.085), 0, s * (z - 0.085)),
        k.block(0.2, 0.14, 0.2, steel, 0.03).at(e * (x - 0.09), y - 0.06, s * (z - 0.09)),
        k.block(0.2, 0.14, 0.2, steel, 0.03).at(e * (x - 0.09), -y + 0.06, s * (z - 0.09)),
      ]),
    ]),
  );
  const side = k.corrugated(long - 0.32, HIGH - 0.34, paint);
  if (marks) k.stamp(side, { wide: long - 0.32, high: HIGH - 0.34, marks });
  side.at(0, 0, z - 0.03);
  const roof = k
    .corrugated(long - 0.3, WIDE - 0.26, paint, 0.55, 0.05)
    .turn(-90, 0, 0)
    .at(0, y - 0.03, 0);
  const blind = k
    .corrugated(WIDE - 0.34, HIGH - 0.34, paint)
    .turn(0, -90, 0)
    .at(-x + 0.05, 0, 0);
  return joined(
    frame,
    side,
    side.copy().flip("z"),
    roof,
    k.block(long - 0.3, 0.08, WIDE - 0.24, steel, 0, 0).at(0, -y + 0.08, 0),
    blind,
    door ? doors(k, paint, steel).at(x - 0.06, 0, 0) : blind.copy().flip("x"),
  );
}

function doors(k: Kit, paint: number, steel: number): Piece {
  const span = WIDE / 2 - 0.25;
  const leaf = (s: number) =>
    joined(
      k.block(0.05, HIGH - 0.36, WIDE / 2 - 0.2, paint, 0.02).at(0, 0, s * (WIDE / 4 - 0.07)),
      ...[0.28, 0.72].map((share) => {
        const z = s * (0.05 + share * span);
        return k.rod([0.07, 0.22 - HIGH / 2, z], [0.07, HIGH / 2 - 0.2, z], 0.028, steel, 6);
      }),
      k.fine && k.block(0.06, 0.07, span * 0.7, steel, 0, 0).at(0.09, -0.25, s * (WIDE / 4 - 0.05)),
    );
  return joined(leaf(1), leaf(-1));
}

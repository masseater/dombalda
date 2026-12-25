import { joined } from "#/forge/index.ts";
import type { Kit, Piece } from "#/forge/index.ts";
import type { Mark } from "#/label/index.ts";
import { huesOf, stock } from "./harbor/steel.ts";

export const HIGH = 2.59;
export const WIDE = 2.44;
export const LONG = { ten: 2.99, twenty: 6.06, stout: 8.53, forty: 12.19 } as const;

export type Face = "right" | "left" | "roof" | "floor" | "front" | "door";

export interface Box {
  long: number;
  paint: number;
  marks?: readonly Mark[];
  doorMarks?: readonly Mark[];
  roofMarks?: readonly Mark[];
  door?: boolean;
  hide?: readonly Face[];
}

const RIB = 0.68;
const BOTH = [-1, 1] as const;

export function cage(k: Kit, long: number, paint: number, high = HIGH): Piece {
  const { steel } = huesOf(k);
  const [x, y, z] = [long / 2, high / 2, WIDE / 2];
  return joined(
    ...BOTH.flatMap((s) => [
      stock(k, long - 0.3, 0.16, 0.14, paint).at(0, y - 0.08, s * (z - 0.07)),
      stock(k, long - 0.3, 0.22, 0.14, paint).at(0, 0.11 - y, s * (z - 0.07)),
      stock(k, 0.14, 0.16, WIDE - 0.3, paint).at(s * (x - 0.07), y - 0.08, 0),
      stock(k, 0.14, 0.22, WIDE - 0.3, paint).at(s * (x - 0.07), 0.11 - y, 0),
      ...BOTH.flatMap((e) => [
        stock(k, 0.2, high - 0.3, 0.2, paint).at(e * (x - 0.1), 0, s * (z - 0.1)),
        stock(k, 0.28, 0.2, 0.24, steel).at(e * (x - 0.12), y - 0.09, s * (z - 0.1)),
        stock(k, 0.28, 0.2, 0.24, steel).at(e * (x - 0.12), 0.09 - y, s * (z - 0.1)),
      ]),
    ]),
  );
}

const sideLabel = ({ long, marks = [] }: Box) => ({ wide: long - 0.36, high: HIGH - 0.36, marks });
const doorLabel = (marks: readonly Mark[]) => ({
  wide: WIDE - 0.42,
  high: HIGH - 0.36,
  marks,
  fine: 80,
});

function crate(k: Kit, box: Box): Piece {
  const { long, paint, marks, doorMarks } = box;
  const side = () =>
    k
      .plate(sideLabel(box))
      .dye(paint)
      .at(0, 0, WIDE / 2 + 0.02);
  return joined(
    stock(k, long, HIGH, WIDE, paint, 0.2),
    marks && side(),
    marks && side().flip("z"),
    doorMarks &&
      k
        .plate(doorLabel(doorMarks))
        .dye(paint)
        .turn(0, 90, 0)
        .at(long / 2 + 0.02, 0, 0),
  );
}

export function container(k: Kit, box: Box): Piece {
  if (!k.fine) return crate(k, box);
  const { long, paint, marks, doorMarks, roofMarks, door = true, hide = [] } = box;
  const { steel } = huesOf(k);
  const [x, y, z] = [long / 2, HIGH / 2, WIDE / 2];
  const [high, wide] = [HIGH - 0.36, WIDE - 0.3];
  const seen = (face: Face) => !hide.includes(face);
  const side = () => {
    const wall = k.corrugated(long - 0.36, high, paint, RIB, 0.09, high / 2);
    if (marks) k.stamp(wall, sideLabel(box));
    return wall.at(0, 0.02, z - 0.03);
  };
  const blind = () => k.corrugated(wide, high, paint, RIB, 0.1, high / 2).at(0, 0.02, x - 0.06);
  const roof = () => {
    const sheet = k.corrugated(long - 0.3, wide, paint, 1.1, 0.05, wide / 2);
    if (roofMarks) k.stamp(sheet, { wide: long - 0.3, high: wide, marks: roofMarks, fine: 36 });
    return sheet.turn(-90, 0, 0).at(0, y - 0.03, 0);
  };
  return joined(
    cage(k, long, paint),
    seen("right") && side(),
    seen("left") && side().flip("z"),
    seen("roof") && roof(),
    seen("floor") && stock(k, long - 0.3, 0.08, wide, steel, 0).at(0, 0.08 - y, 0),
    seen("front") && blind().turn(0, -90, 0),
    seen("door") &&
      (door ? doors(k, paint, doorMarks).at(x - 0.09, 0.02, 0) : blind().turn(0, 90, 0)),
  );
}

function doors(k: Kit, paint: number, marks?: readonly Mark[]): Piece {
  const leaf = (s: number) => doorLeaf(k, paint).at(0, 0, s * (WIDE / 4 - 0.04));
  const both = joined(leaf(1), leaf(-1));
  if (!marks) return both;
  both.turn(0, -90, 0);
  k.stamp(both, doorLabel(marks));
  return both.turn(0, 90, 0);
}

export function doorLeaf(k: Kit, paint: number): Piece {
  const { bare } = huesOf(k);
  const [wide, high] = [WIDE / 2 - 0.2, HIGH - 0.36];
  return joined(
    k.corrugated(high, wide, paint, 0.74, 0.07).turn(0, 0, 90).turn(0, 90, 0).at(0.03, 0, 0),
    ...[-0.24, 0.24].flatMap((z) => [
      stock(k, 0.08, high - 0.06, 0.08, bare, 0.3).at(0.1, 0, z),
      stock(k, 0.12, 0.14, 0.22, bare).at(0.1, -0.28, z),
    ]),
  );
}

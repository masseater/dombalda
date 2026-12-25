import { joined } from "#/forge/index.ts";
import type { Kit, P2, Piece, V3 } from "#/forge/index.ts";
import { boat, gaping, tarped } from "./cargo.ts";
import { container, HIGH, LONG } from "../container.ts";
import { dressed } from "./livery.ts";
import type { FirmName } from "./livery.ts";
import { disc, huesOf, sheaves, stock, strut } from "./steel.ts";

const [DECK_HIGH, DECK_OUT] = [21.2, 3.05];
const COLUMN = 2.52;
const TIER = 2.64;

export interface Lashed {
  what: FirmName | "boat";
  serial?: number;
  x: number;
  column: number;
  tier: number;
  long?: number;
  yaw?: number;
  roll?: number;
  kind?: "tarped" | "gaping";
}

const tilted = (piece: Piece, lean: number) => piece.turn(lean, 0, 0).at(0, DECK_HIGH, DECK_OUT);

export function centreOf({ x, column, tier }: Lashed, lean: number): V3 {
  const a = (lean * Math.PI) / 180;
  const [out, up] = [(column + 0.5) * COLUMN, (tier + 0.5) * TIER];
  return [
    x,
    DECK_HIGH + Math.cos(a) * up - Math.sin(a) * out,
    DECK_OUT + Math.sin(a) * up + Math.cos(a) * out,
  ];
}

export function seatOf(spec: Lashed, lean: number): V3 {
  const a = ((lean + (spec.roll ?? 0)) * Math.PI) / 180;
  const [x, y, z] = centreOf(spec, lean);
  return [x, y - (Math.cos(a) * HIGH) / 2, z - (Math.sin(a) * HIGH) / 2];
}

export function lashed(k: Kit, spec: Lashed, lean: number): Piece {
  const { what, serial = 0, x, column, tier, long = LONG.twenty, yaw = 0, roll = 0, kind } = spec;
  const cloth = k.paint({ color: 0x39463f, rough: 0.92 });
  const load = () => {
    if (what === "boat") return boat(k).at(0, 0.1, 0);
    const box = { long, ...dressed(k, what, long, serial) };
    if (kind === "tarped") return tarped(k, box, cloth);
    return kind === "gaping" ? gaping(k, box, 102).turn(0, 180, 0) : container(k, box);
  };
  const piece = load()
    .turn(0, yaw + (serial % 2 ? 180 : 0), 0)
    .turn(roll, 0, 0)
    .at(x, (tier + 0.5) * TIER, (column + 0.5) * COLUMN);
  return tilted(piece, lean);
}

export function girdle(k: Kit, lean: number): Piece {
  const { bone, steel, gold, deep } = huesOf(k);
  const blade: P2[] = [
    [-4.2, 20.4],
    [5.9, 20.6],
    [6.4, 18.8],
    [5.4, 16.8],
    [3, 16.8],
    [-2.4, 18.6],
  ];
  const deck = joined(
    ...[-4.9, -0.9, 3, 6].map((x) => stock(k, 0.4, 0.46, 5.3, bone).at(x, -0.26, 2.6)),
    ...[0.3, 2.6, 5].map((z) => stock(k, 11.8, 0.42, 0.34, bone).at(0.6, -0.3, z)),
    k.fine && stock(k, 11.4, 0.08, 0.7, steel).at(0.6, 0.02, 5.5),
  );
  const knee = (x: number) =>
    k.fine && strut(k, [x, 19.3, 7.6], [x + 0.2, 17.9, 5.4], 0.28, 0.28, steel);
  return joined(
    tilted(deck, lean),
    k.prism(blade, 0.34, deep, { bevel: 0.07, wear: 0.16 }).at(0, 0, 4.3),
    knee(-3.4),
    knee(0.4),
    disc(k, 2.15, 1.7, steel, 20).at(4.2, 18.6, 5.1),
    disc(k, 1.1, 2.4, gold, 12).at(4.2, 18.6, 5.1),
    sheaves(k, 3, 1.1, 0.42, steel).at(1.4, 18.7, 6.3),
  );
}

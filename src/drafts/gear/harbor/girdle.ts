import { joined } from "#/forge/index.ts";
import type { Kit, Piece, V3 } from "#/forge/index.ts";
import { boat, gaping, tarped } from "./cargo.ts";
import { container, HIGH, LONG } from "../container.ts";
import { dressed } from "./livery.ts";
import type { FirmName } from "./livery.ts";
import { disc, huesOf, sheaves, stock, strut } from "./steel.ts";

const [DECK_HIGH, DECK_OUT] = [20.7, 8.1];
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
  const { steel, ink, bare, rope } = huesOf(k);
  const deck = joined(
    ...[-0.2, 2.5, 5.2].map((x) => stock(k, 0.36, 0.42, 5, steel).at(x, -0.24, 0)),
    ...[-1.5, 1.5].map((z) => stock(k, 6.2, 0.36, 0.34, steel).at(2.5, -0.3, z)),
  );
  const post = (x: number, z: number) =>
    strut(k, [x, 19.8, 5.6], [x + (x - 2.8) * 0.5, 20.6 - z * 0.6, 7.6 + z], 0.34, 0.4, steel);
  return joined(
    tilted(deck, lean),
    post(1.7, -1),
    post(3.9, -1),
    k.fine && post(1.7, 0.6),
    k.fine && post(3.9, 0.6),
    k.bar([1, 19.4, 2.4], [2.6, 19.4, 5.2], 1.7, 1.8, steel),
    disc(k, 1.95, 1.3, steel, 20).at(2.8, 19.4, 5.1),
    disc(k, 0.95, 2.1, bare, 12).at(2.8, 19.4, 5.1),
    sheaves(k, 3, 0.95, 0.4, ink).at(0.4, 20.6, 4.2),
    k.fine && k.rod([0.4, 21.4, 4.2], [-3.4, 19.4, 3], 0.08, rope, 5),
  );
}

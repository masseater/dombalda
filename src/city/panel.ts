import { float } from "three/tsl";
import { Color } from "three/webgpu";
import type { Quaternion, Vector3 } from "three/webgpu";
import { f1 } from "#/render/index.ts";
import type { F1, F4 } from "#/render/index.ts";
import type { FinishName, StyleName } from "./styles.ts";
import { FINISHES, STYLES } from "./styles.ts";
import { Table } from "./table.ts";
import type { Row } from "./table.ts";

export interface Panel {
  lot: number;
  at: Vector3;
  turn: Quaternion;
  wide: number;
  high: number;
  lean?: readonly [left: number, right: number];
  bays: number;
  floors: number;
  style: StyleName;
  finish: FinishName;
  seed: number;
  wall: number;
  trim: number;
  thick?: number;
  shade?: number;
  inner?: boolean;
}

export const FINISH_STEP = 64;

const placesOf = (table: object) => new Map(Object.keys(table).map((name, n) => [name, n]));
const [styleAt, finishAt] = [placesOf(STYLES), placesOf(FINISHES)];

export interface PanelNodes {
  at: F4;
  turn: F4;
  size: F4;
  look: F4;
  wall: F4;
  trim: F4;
}

const [wall, trim] = [new Color(), new Color()];

const rowOf = (panel: Panel): Row => {
  const { at, turn, wide, high, lean = [0, 0], bays, floors, seed, lot } = panel;
  wall.setHex(panel.wall);
  trim.setHex(panel.trim);
  const kind = styleAt.get(panel.style)! + finishAt.get(panel.finish)! * FINISH_STEP;
  return [
    [at.x, at.y, at.z, lot],
    [turn.x, turn.y, turn.z, turn.w],
    [wide, high, Math.max(1, bays), Math.max(1, floors)],
    [lean[0], lean[1], kind, seed],
    [wall.r, wall.g, wall.b, panel.thick ?? 0.3],
    [trim.r, trim.g, trim.b, panel.inner ? -1 : (panel.shade ?? 0)],
  ];
};

export class PanelTable {
  readonly #table: Table;

  constructor(panels: readonly Panel[]) {
    this.#table = new Table(panels.map(rowOf), 6);
  }

  read(id: F1): PanelNodes {
    const texel = this.#table.read(id);
    return {
      at: texel(0),
      turn: texel(1),
      size: texel(2),
      look: texel(3),
      wall: texel(4),
      trim: texel(5),
    };
  }
}

export const acrossAt = ({ size, look }: PanelNodes, x: F1, y: F1): F1 =>
  f1(
    look.x
      .mul(y)
      .mul(float(1).sub(x))
      .add(size.x.sub(look.y.mul(y)).mul(x)),
  );

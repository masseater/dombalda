import { Quaternion, Vector3 } from "three/webgpu";
import { LOTS } from "#/rules/index.ts";
import type { Box } from "./boxes.ts";
import type { Panel } from "./panel.ts";
import type { Town } from "./town.ts";

export interface Item {
  id: number;
  x: number;
  z: number;
  low: number;
  high: number;
  bulk: number;
}

export interface Yard {
  walls: Item[];
  rooms: Item[];
  boxes: Item[];
  goods: Item[];
  props: Item[];
  ruins: Item[];
  wrecks: Item[];
}

const up = new Vector3();
const spin = new Quaternion();

const ofPanel = ({ at, turn, wide, high }: Panel, id: number): Item => {
  const far = up.set(wide, high, 0).applyQuaternion(turn);
  return {
    id,
    x: at.x + far.x / 2,
    z: at.z + far.z / 2,
    low: Math.min(at.y, at.y + far.y),
    high: Math.max(at.y, at.y + far.y),
    bulk: Math.max(wide, high),
  };
};

const ofBox = ({ at, turn, size }: Box, id: number): Item => {
  up.set(0, 1, 0).applyQuaternion(spin.copy(turn).invert());
  const half = (Math.abs(up.x) * size[0] + Math.abs(up.y) * size[1] + Math.abs(up.z) * size[2]) / 2;
  const [large = 0, middle = 0] = size.toSorted((a, b) => b - a);
  const bulk = Math.sqrt(large * middle);
  return { id, x: at.x, z: at.z, low: at.y - half, high: at.y + half, bulk };
};

const largest = (a: Item, b: Item): number => b.bulk - a.bulk;

export function yards({ panels, boxes, props }: Town): Yard[] {
  const all = Array.from({ length: LOTS.length + 1 }, (): Yard => ({
    walls: [],
    rooms: [],
    boxes: [],
    goods: [],
    props: [],
    ruins: [],
    wrecks: [],
  }));
  panels.forEach((panel, id) =>
    all[panel.lot]![panel.inner ? "rooms" : "walls"].push(ofPanel(panel, id)),
  );
  boxes.forEach((box, id) => {
    const place = box.ruin ? "wrecks" : box.inner ? "goods" : "boxes";
    all[box.lot]![place].push(ofBox(box, id));
  });
  props.forEach(({ lot, at, size, ruin }, id) => {
    const { x, y, z } = at;
    all[lot]![ruin ? "ruins" : "props"].push({ id, x, z, low: y, high: y + size, bulk: size });
  });
  for (const { boxes, goods } of all) for (const each of [boxes, goods]) each.sort(largest);
  return all;
}

export type Ridge = readonly [x: number, z: number] | null;

export const roofed = ({ low }: Item, high: number): boolean => low > high * 0.55;

export const ridges = (all: readonly Yard[]): Ridge[] =>
  LOTS.map((lot) => {
    const [top] = all[lot.id]!.walls.filter((item) => roofed(item, lot.h)).toSorted(
      (a, b) => b.bulk - a.bulk,
    );
    if (!top) return null;
    const [x, z] = [top.x - lot.x, top.z - lot.z];
    if (Math.hypot(x, z) < Math.min(lot.w, lot.d) * 0.12) return null;
    return Math.abs(x) > Math.abs(z) ? [1, 0] : [0, 1];
  });

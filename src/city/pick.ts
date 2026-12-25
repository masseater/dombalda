import type { Quality } from "#/render/index.ts";
import { LOTS } from "#/rules/index.ts";
import type { Lot } from "#/rules/index.ts";
import type { Falls } from "./falls.ts";
import { burning } from "./openness.ts";
import type { Prop, PropName } from "./props.ts";
import type { Sight } from "./sight.ts";
import { NOWHERE } from "./state.ts";
import type { LotState } from "./state.ts";
import { PART } from "./table.ts";
import type { Veils } from "./veils.ts";
import type { Item, Yard } from "./yard.ts";

interface Reach {
  box: number;
  shade: { far: number; least: number; box: number };
  prop: number;
  fine: number;
  middle: number;
  mound: readonly [near: number, middle: number];
}
const REACH: Record<Quality, Reach> = {
  high: {
    box: 0.0042,
    shade: { far: 290, least: 0.8, box: 0.011 },
    prop: 0.0052,
    fine: 42,
    middle: 95,
    mound: [55, 125],
  },
  mid: {
    box: 0.0065,
    shade: { far: 260, least: 1.2, box: 0.017 },
    prop: 0.008,
    fine: 28,
    middle: 65,
    mound: [40, 95],
  },
  low: {
    box: 0.012,
    shade: { far: 170, least: 2, box: 0.03 },
    prop: 0.016,
    fine: 14,
    middle: 38,
    mound: [16, 55],
  },
};
const ACROSS = 300;
const CAST = 0.05;
const FOOT = 1;

export const GRADES = ["fine", "rough", "far", "shade"] as const;
export type Grade = (typeof GRADES)[number];
export const LAYS = ["near", "middle", "far"] as const;
export type Lay = (typeof LAYS)[number];

export interface Into {
  push(id: number): void;
}

export interface Layers {
  walls: Record<"whole" | "torn" | "stub" | "shade", Into>;
  boxes: Record<"whole" | "torn" | "shade", Into>;
  mounds: Record<Lay, Into>;
  props: ReadonlyMap<PropName, Record<Grade, Into>>;
}

export interface Build {
  reach: number;
  far: boolean;
}

export interface PickMeans {
  yards: readonly Yard[];
  props: readonly Prop[];
  builds: ReadonlyMap<PropName, Build>;
  state: LotState;
  falls: Falls;
  veils: Veils;
  quality: Quality;
}

interface Seen {
  id: number;
  far: number;
}

export class Pick {
  readonly #means: PickMeans;
  readonly #reach: Reach;

  constructor(means: PickMeans) {
    this.#means = means;
    this.#reach = REACH[means.quality];
  }

  gather(sight: Sight, into: Layers): Lot[] {
    const { falls } = this.#means;
    const alight: Lot[] = [];
    const seen: Seen[] = [];
    for (const lot of LOTS) {
      const [id, far] = [lot.id, sight.far(lot)];
      const [down, moving] = [falls.down(id), falls.has(id) && !falls.down(id)];
      if (moving || sight.sees(lot)) seen.push({ id, far });
      if (!down && far < this.#reach.shade.far && (moving || sight.shaded(lot)))
        this.#shade(id, far, into);
    }
    for (const each of seen.toSorted((a, b) => a.far - b.far)) {
      const lot = LOTS[each.id]!;
      if (falls.down(each.id)) {
        this.#fallen(each, into);
        if (burning(lot)) alight.push(lot);
      } else this.#standing(each, into);
      this.#props(each, into);
    }
    this.#whole({ id: NOWHERE, far: ACROSS }, into);
    return alight;
  }

  #standing({ id, far }: Seen, into: Layers): void {
    const { falls, state, veils, yards } = this.#means;
    const fade = veils.fade(id);
    const plain = !falls.has(id) && !fade && !veils.opened(id) && !state.holes[id]!.length;
    if (plain) {
      this.#whole({ id, far }, into);
      return;
    }
    const { walls, rooms, boxes, goods } = yards[id]!;
    const least = far * this.#reach.box;
    this.#put(into.walls.torn, id, walls, 0, true);
    if (fade >= 1) {
      const feet = boxes.filter(({ low }) => low < FOOT);
      this.#put(into.boxes.torn, id, feet, least, false);
      return;
    }
    this.#put(into.boxes.torn, id, boxes, least, false);
    if (fade > 0) return;
    this.#put(into.walls.torn, id, rooms, 0, true);
    this.#put(into.boxes.torn, id, goods, least, false);
  }

  #fallen({ id, far }: Seen, into: Layers): void {
    const { walls, boxes, wrecks } = this.#means.yards[id]!;
    this.#put(into.walls.stub, id, walls, 0, true);
    this.#put(into.boxes.torn, id, boxes, far * this.#reach.box, false);
    for (const { id: item } of wrecks) into.boxes.whole.push(item);
    if (LOTS[id]!.kind === "rail") return;
    const [near, middle] = this.#reach.mound;
    into.mounds[far < near ? "near" : far < middle ? "middle" : "far"].push(id);
  }

  #whole({ id, far }: Seen, into: Layers): void {
    const { walls, boxes } = this.#means.yards[id]!;
    const least = far * this.#reach.box;
    for (const item of walls) into.walls.whole.push(item.id);
    for (const item of boxes) {
      if (item.bulk < least) break;
      into.boxes.whole.push(item.id);
    }
  }

  #shade(id: number, far: number, into: Layers): void {
    const { walls, boxes } = this.#means.yards[id]!;
    const { least, box } = this.#reach.shade;
    this.#put(into.walls.shade, id, walls, 0, true);
    this.#put(into.boxes.shade, id, boxes, Math.max(least, far * box), false);
  }

  #put(into: Into, id: number, items: readonly Item[], least: number, wall: boolean): void {
    const { falls } = this.#means;
    for (const item of items) {
      if (item.bulk < least) break;
      for (const part of falls.parts(id, item, wall)) into.push(item.id + part * PART);
    }
  }

  #props({ id, far }: Seen, into: Layers): void {
    const { falls, props: all, state, veils, yards } = this.#means;
    const { props, ruins } = yards[id]!;
    if (falls.down(id)) for (const item of ruins) this.#prop(item, far, [0], into);
    const holes = state.holes[id]!;
    const gone = veils.fade(id) >= 1;
    for (const item of props) {
      const { at } = all[item.id]!;
      if (gone && item.low >= FOOT) continue;
      if (holes.some((h) => Math.hypot(at.x - h.x, at.y - h.y, at.z - h.z) < h.size)) continue;
      this.#prop(item, far, falls.parts(id, item, false), into);
    }
  }

  #prop(item: Item, far: number, parts: readonly number[], into: Layers): void {
    const { props, builds } = this.#means;
    const { name, size } = props[item.id]!;
    const build = builds.get(name)!;
    const bulk = build.reach * size;
    const { prop, fine, middle } = this.#reach;
    if (bulk < far * prop) return;
    const distant = build.far && far > middle + bulk * 4;
    const grade = far < fine + bulk * 2 ? "fine" : distant ? "far" : "rough";
    const lists = into.props.get(name)!;
    for (const part of parts) {
      lists[grade].push(item.id + part * PART);
      if (bulk > far * CAST) lists.shade.push(item.id + part * PART);
    }
  }
}

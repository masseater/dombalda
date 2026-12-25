import { Group, Quaternion, Vector3 } from "three/webgpu";
import type { Object3D, Texture } from "three/webgpu";
import { CASTERS } from "#/cast/index.ts";
import { LOTS } from "#/rules/index.ts";
import { boxMaterial, boxShape, boxTable } from "./boxes.ts";
import type { Box } from "./boxes.ts";
import { facade } from "./facade.ts";
import type { Falls } from "./falls.ts";
import { Light } from "./light.ts";
import { PanelTable } from "./panel.ts";
import type { Panel } from "./panel.ts";
import { openProps, propTable } from "./props.ts";
import type { Cut, Prop, PropName } from "./props.ts";
import { NOWHERE } from "./state.ts";
import type { LotState } from "./state.ts";
import { PART, Sheet } from "./table.ts";
import type { Peep } from "./tear.ts";
import type { Town } from "./town.ts";
import { panelShape, wallMaterial } from "./walls.ts";

const FINE = 0.0032;
const CLOSE = 95;
const SHADED = 170;
const TORN = { walls: 6000, boxes: 12000 } as const;

interface Item {
  id: number;
  low: number;
  high: number;
  bulk: number;
}

interface Owned {
  walls: Item[];
  rooms: Item[];
  boxes: Item[];
  goods: Item[];
  props: Item[];
  ruins: Item[];
}

const up = new Vector3();
const spin = new Quaternion();

const heightOf = ({ at, turn, high }: Panel): readonly [number, number] => {
  const rise = up.set(0, high, 0).applyQuaternion(turn).y;
  return [Math.min(at.y, at.y + rise), Math.max(at.y, at.y + rise)];
};

const spanOf = ({ at, turn, size }: Box): readonly [number, number] => {
  up.set(0, 1, 0).applyQuaternion(spin.copy(turn).invert());
  const half = (Math.abs(up.x) * size[0] + Math.abs(up.y) * size[1] + Math.abs(up.z) * size[2]) / 2;
  return [at.y - half, at.y + half];
};

const owned = ({ panels, boxes, props }: Town): Owned[] => {
  const all = Array.from({ length: LOTS.length + 1 }, (): Owned => ({
    walls: [],
    rooms: [],
    boxes: [],
    goods: [],
    props: [],
    ruins: [],
  }));
  panels.forEach((panel, id) => {
    const [low, high] = heightOf(panel);
    all[panel.lot]![panel.inner ? "rooms" : "walls"].push({ id, low, high, bulk: panel.wide });
  });
  boxes.forEach((box, id) => {
    const [low, high] = spanOf(box);
    all[box.lot]![box.inner ? "goods" : "boxes"].push({
      id,
      low,
      high,
      bulk: Math.max(...box.size),
    });
  });
  props.forEach(({ lot, at, size, ruin }, id) => {
    all[lot]![ruin ? "ruins" : "props"].push({ id, low: at.y, high: at.y + size, bulk: size });
  });
  return all;
};

interface Cast {
  fine: Sheet;
  rough: Sheet;
  shade: Sheet;
  reach: number;
}

interface Lists {
  whole: number[];
  torn: number[];
}
const fresh = (): Lists => ({ whole: [], torn: [] });

export class Show {
  readonly object: Object3D = new Group();
  readonly #owned: readonly Owned[];
  readonly #props: readonly Prop[];
  readonly #state: LotState;
  readonly #falls: Falls;
  readonly #walls: { whole: Sheet; torn: Sheet };
  readonly #boxes: { whole: Sheet; torn: Sheet };
  readonly #casts = new Map<PropName, Cast>();

  private constructor(
    town: Town,
    cuts: Map<PropName, Cut>,
    signs: Texture,
    state: LotState,
    peep: Peep,
    falls: Falls,
  ) {
    this.#owned = owned(town);
    this.#props = town.props;
    this.#state = state;
    this.#falls = falls;
    const walls = { table: new PanelTable(town.panels), facade: facade(new Light()), state, peep };
    const boxes = { table: boxTable(town.boxes), art: signs, state, peep };
    this.#walls = {
      whole: new Sheet(panelShape(), wallMaterial(walls, false), town.panels.length),
      torn: new Sheet(panelShape(), wallMaterial(walls, true), TORN.walls),
    };
    this.#boxes = {
      whole: new Sheet(boxShape(), boxMaterial(boxes, false), town.boxes.length),
      torn: new Sheet(boxShape(), boxMaterial(boxes, true), TORN.boxes),
    };
    for (const { mesh } of [...Object.values(this.#walls), ...Object.values(this.#boxes)]) {
      mesh.castShadow = mesh.receiveShadow = true;
      this.object.add(mesh);
    }
    for (const [name, { fine, rough, material, reach }] of cuts) {
      const most = town.props.filter((prop) => prop.name === name).length;
      const [a, b, c] = [fine, rough, rough].map((shape) => new Sheet(shape, material, most)) as [
        Sheet,
        Sheet,
        Sheet,
      ];
      a.mesh.receiveShadow = b.mesh.receiveShadow = true;
      c.mesh.castShadow = true;
      c.mesh.layers.set(CASTERS);
      this.object.add(a.mesh, b.mesh, c.mesh);
      this.#casts.set(name, { fine: a, rough: b, shade: c, reach });
    }
  }

  static async open(
    town: Town,
    signs: Texture,
    state: LotState,
    peep: Peep,
    falls: Falls,
  ): Promise<Show> {
    const cuts = await openProps({ table: propTable(town.props), state, peep });
    return new Show(town, cuts, signs, state, peep, falls);
  }

  gather(eye: Vector3, cut: ReadonlySet<number>): void {
    const [walls, boxes] = [fresh(), fresh()];
    const props = new Map<PropName, Record<"fine" | "rough" | "shade", number[]>>();
    for (const name of this.#casts.keys()) props.set(name, { fine: [], rough: [], shade: [] });
    const order = LOTS.map((lot) => ({
      id: lot.id,
      far: Math.max(1, Math.hypot(lot.x - eye.x, lot.z - eye.z) - Math.hypot(lot.w, lot.d) / 2),
    })).toSorted((a, b) => a.far - b.far);
    for (const { id, far } of [...order, { id: NOWHERE, far: 1 }]) {
      const own = this.#owned[id]!;
      const holes = this.#state.holes[id] ?? [];
      const torn = cut.has(id) || holes.length > 0 || this.#falls.has(id);
      const way = torn ? "torn" : "whole";
      const least = far * FINE;
      const put = (into: number[], items: readonly Item[], wall: boolean) => {
        for (const { id: item, low, high, bulk } of items)
          if (wall || bulk > least)
            for (const part of this.#falls.parts(id, low, high, wall))
              into.push(item + part * PART);
      };
      put(walls[way], own.walls, true);
      put(boxes[way], own.boxes, false);
      if (torn && !this.#falls.down(id)) {
        put(walls.torn, own.rooms, true);
        put(boxes.torn, own.goods, false);
      }
      const ruined = this.#falls.down(id);
      for (const { id: item, low, high } of ruined ? own.ruins : own.props) {
        const { name, at, size } = this.#props[item]!;
        const cast = this.#casts.get(name)!;
        const bulk = cast.reach * size;
        if (bulk < least * 1.4) continue;
        if (!ruined && holes.some((h) => Math.hypot(at.x - h.x, at.y - h.y, at.z - h.z) < h.size))
          continue;
        const parts = ruined ? [0] : this.#falls.parts(id, low, high, false);
        const lists = props.get(name)!;
        for (const part of parts) {
          lists[far < CLOSE * Math.max(1, bulk * 0.3) ? "fine" : "rough"].push(item + part * PART);
          if (far < SHADED) lists.shade.push(item + part * PART);
        }
      }
    }
    for (const way of ["whole", "torn"] as const) {
      this.#walls[way].show(walls[way]);
      this.#boxes[way].show(boxes[way]);
    }
    for (const [name, cast] of this.#casts)
      for (const level of ["fine", "rough", "shade"] as const)
        cast[level].show(props.get(name)![level]);
  }
}

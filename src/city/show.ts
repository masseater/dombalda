import { Group } from "three/webgpu";
import type { Object3D, Texture, Vector3 } from "three/webgpu";
import { CASTERS } from "#/cast/index.ts";
import { LOTS } from "#/rules/index.ts";
import type { Lot } from "#/rules/index.ts";
import { boxMaterial, boxShape, boxTable } from "./boxes.ts";
import { facade } from "./facade.ts";
import type { Falls } from "./falls.ts";
import { Flames } from "./flames.ts";
import { Light } from "./light.ts";
import { litBy } from "./lamplight.ts";
import { openMounds } from "./mounds.ts";
import { burning } from "./openness.ts";
import type { Openness } from "./openness.ts";
import { PanelTable } from "./panel.ts";
import { openProps, propTable } from "./props.ts";
import type { Cut, Prop, PropName } from "./props.ts";
import { Slabs } from "./slabs.ts";
import { NOWHERE } from "./state.ts";
import type { LotState } from "./state.ts";
import { PART, Sheet } from "./table.ts";
import type { Peep } from "./tear.ts";
import type { Town } from "./town.ts";
import { panelShape, wallMaterial } from "./walls.ts";
import type { Item, Yard } from "./yard.ts";

const TORN = { walls: 6000, boxes: 12000 } as const;

interface Reach {
  least: number;
  prop: number;
  fine: number;
  shade: number;
  mound: number;
}
const REACH: Record<"full" | "light", Reach> = {
  full: { least: 0.0032, prop: 0.0045, fine: 46, shade: 170, mound: 120 },
  light: { least: 0.007, prop: 0.012, fine: 14, shade: 70, mound: 45 },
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
  stub: number[];
}
const fresh = (): Lists => ({ whole: [], torn: [], stub: [] });

export interface Means {
  town: Town;
  yards: readonly Yard[];
  signs: Texture;
  state: LotState;
  peep: Peep;
  falls: Falls;
  open: Openness;
  light: boolean;
}

export class Show {
  readonly object: Object3D = new Group();
  readonly slabs: Slabs;
  readonly #yards: readonly Yard[];
  readonly #props: readonly Prop[];
  readonly #state: LotState;
  readonly #falls: Falls;
  readonly #reach: Reach;
  readonly #walls: Record<keyof Lists, Sheet>;
  readonly #boxes: Record<"whole" | "torn", Sheet>;
  readonly #mounds: { fine: Sheet; rough: Sheet };
  readonly #flames = new Flames();
  readonly #casts = new Map<PropName, Cast>();

  private constructor(means: Means, cuts: Map<PropName, Cut>) {
    const { town, state, peep, falls, open } = means;
    this.#yards = means.yards;
    this.#props = town.props;
    this.#state = state;
    this.#falls = falls;
    this.#reach = REACH[means.light ? "light" : "full"];
    const lit = litBy(open);
    const own = { state, peep, lit };
    const walls = { table: new PanelTable(town.panels), facade: facade(new Light()), ...own };
    const boxes = { table: boxTable(town.boxes), art: means.signs, ...own };
    const torn = wallMaterial(walls, true);
    this.#walls = {
      whole: new Sheet(panelShape(), wallMaterial(walls, false), town.panels.length),
      torn: new Sheet(panelShape(), torn, TORN.walls),
      stub: new Sheet(panelShape(), torn, TORN.walls),
    };
    this.#boxes = {
      whole: new Sheet(boxShape(), boxMaterial(boxes, false), town.boxes.length),
      torn: new Sheet(boxShape(), boxMaterial(boxes, true), TORN.boxes),
    };
    for (const { mesh } of [...Object.values(this.#walls), ...Object.values(this.#boxes)]) {
      mesh.castShadow = mesh !== this.#walls.stub.mesh;
      mesh.receiveShadow = true;
      this.object.add(mesh);
    }
    this.#mounds = openMounds(town.mounds, open);
    this.slabs = new Slabs(town.panels, means.yards, walls);
    const heaps = [this.#mounds.fine.mesh, this.#mounds.rough.mesh];
    this.object.add(...heaps, this.slabs.mesh, this.#flames.mesh);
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

  static async open(means: Means): Promise<Show> {
    const { town, state, peep, open } = means;
    const lit = litBy(open);
    return new Show(means, await openProps({ table: propTable(town.props), state, peep, lit }));
  }

  gather(eye: Vector3, cut: ReadonlySet<number>): void {
    const [walls, boxes] = [fresh(), fresh()];
    const mounds: Record<"fine" | "rough", number[]> = { fine: [], rough: [] };
    const alight: Lot[] = [];
    const props = new Map<PropName, Record<"fine" | "rough" | "shade", number[]>>();
    for (const name of this.#casts.keys()) props.set(name, { fine: [], rough: [], shade: [] });
    const order = LOTS.map((lot) => ({
      id: lot.id,
      far: Math.max(1, Math.hypot(lot.x - eye.x, lot.z - eye.z) - Math.hypot(lot.w, lot.d) / 2),
    })).toSorted((a, b) => a.far - b.far);
    for (const { id, far } of [...order, { id: NOWHERE, far: 1 }]) {
      const own = this.#yards[id]!;
      const down = this.#falls.down(id);
      const torn = cut.has(id) || (this.#state.holes[id]?.length ?? 0) > 0 || this.#falls.has(id);
      const least = far * this.#reach.least;
      const put = (into: number[], items: readonly Item[], wall: boolean) => {
        for (const item of items)
          if (wall || item.bulk > least)
            for (const part of this.#falls.parts(id, item, wall)) into.push(item.id + part * PART);
      };
      const way = torn ? "torn" : "whole";
      put(walls[down ? "stub" : way], own.walls, true);
      put(boxes[way], own.boxes, false);
      if (torn && !down) {
        put(walls.torn, own.rooms, true);
        put(boxes.torn, own.goods, false);
      }
      if (down) for (const { id: item } of own.wrecks) boxes.whole.push(item);
      if (down && LOTS[id]!.kind !== "rail")
        mounds[far < this.#reach.mound ? "fine" : "rough"].push(id);
      if (down && burning(LOTS[id]!)) alight.push(LOTS[id]!);
      this.#place(id, far, props);
    }
    for (const way of ["whole", "torn", "stub"] as const) this.#walls[way].show(walls[way]);
    for (const way of ["whole", "torn"] as const) this.#boxes[way].show(boxes[way]);
    for (const level of ["fine", "rough"] as const) this.#mounds[level].show(mounds[level]);
    this.#flames.show(alight);
    for (const [name, cast] of this.#casts)
      for (const level of ["fine", "rough", "shade"] as const)
        cast[level].show(props.get(name)![level]);
  }

  #place(
    id: number,
    far: number,
    into: ReadonlyMap<PropName, Record<"fine" | "rough" | "shade", number[]>>,
  ): void {
    const { props, ruins } = this.#yards[id]!;
    const down = this.#falls.down(id);
    const holes = this.#state.holes[id] ?? [];
    const { prop: least, fine, shade } = this.#reach;
    const add = (item: Item, parts: readonly number[]) => {
      const { name, size } = this.#props[item.id]!;
      const bulk = this.#casts.get(name)!.reach * size;
      if (bulk < far * least) return;
      const lists = into.get(name)!;
      for (const part of parts) {
        lists[far < fine + bulk * 4 ? "fine" : "rough"].push(item.id + part * PART);
        if (far < shade) lists.shade.push(item.id + part * PART);
      }
    };
    if (down) for (const item of ruins) add(item, [0]);
    for (const item of props) {
      const { at } = this.#props[item.id]!;
      if (holes.some((h) => Math.hypot(at.x - h.x, at.y - h.y, at.z - h.z) < h.size)) continue;
      add(item, this.#falls.parts(id, item, false));
    }
  }
}

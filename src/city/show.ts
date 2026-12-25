import { Group } from "three/webgpu";
import type { Object3D, Texture } from "three/webgpu";
import { CASTERS } from "#/cast/index.ts";
import type { Quality } from "#/render/index.ts";
import { boxMaterial, boxShape, boxTable } from "./boxes.ts";
import { facade } from "./facade.ts";
import type { Falls } from "./falls.ts";
import { Flames } from "./flames.ts";
import { Light } from "./light.ts";
import { litBy } from "./lamplight.ts";
import { openMounds } from "./mounds.ts";
import type { Openness } from "./openness.ts";
import { PanelTable } from "./panel.ts";
import { Pick } from "./pick.ts";
import type { Grade, Lay } from "./pick.ts";
import { openProps, propTable } from "./props.ts";
import type { Cut, PropName } from "./props.ts";
import { boxShade, wallShade } from "./shades.ts";
import type { Sight } from "./sight.ts";
import { Slabs } from "./slabs.ts";
import type { LotState } from "./state.ts";
import { Sheet } from "./table.ts";
import type { Aisle } from "./tear.ts";
import type { Town } from "./town.ts";
import type { Veils } from "./veils.ts";
import { panelShape, wallMaterial } from "./walls.ts";
import type { Yard } from "./yard.ts";

const TORN = { walls: 6000, boxes: 12000 } as const;

export interface Means {
  town: Town;
  yards: readonly Yard[];
  signs: Texture;
  state: LotState;
  aisle: Aisle;
  falls: Falls;
  veils: Veils;
  open: Openness;
  quality: Quality;
}

export class Show {
  readonly object: Object3D = new Group();
  readonly slabs: Slabs;
  readonly #pick: Pick;
  readonly #walls: Record<"whole" | "torn" | "stub" | "shade", Sheet>;
  readonly #boxes: Record<"whole" | "torn" | "shade", Sheet>;
  readonly #mounds: Record<Lay, Sheet>;
  readonly #props = new Map<PropName, Record<Grade, Sheet>>();
  readonly #flames = new Flames();
  readonly #sheets: Sheet[] = [];

  private constructor(means: Means, cuts: ReadonlyMap<PropName, Cut>) {
    const { town, yards, state, aisle, falls, veils, open, quality } = means;
    const own = { state, aisle, lit: litBy(open) };
    const [panels, blocks] = [new PanelTable(town.panels), boxTable(town.boxes)];
    const walls = { table: panels, facade: facade(new Light()), ...own };
    const boxes = { table: blocks, art: means.signs, ...own };
    const [wide, many] = [town.panels.length, town.boxes.length];
    const [quad, block, torn] = [panelShape(), boxShape(), wallMaterial(walls, true)];
    this.#walls = {
      whole: this.#seen(new Sheet(quad, wallMaterial(walls, false), wide)),
      torn: this.#seen(new Sheet(quad, torn, TORN.walls)),
      stub: this.#seen(new Sheet(quad, torn, TORN.walls)),
      shade: this.#cast(new Sheet(quad, wallShade(panels, state), wide)),
    };
    this.#boxes = {
      whole: this.#seen(new Sheet(block, boxMaterial(boxes, false), many)),
      torn: this.#seen(new Sheet(block, boxMaterial(boxes, true), TORN.boxes)),
      shade: this.#cast(new Sheet(block, boxShade(blocks, state), many)),
    };
    this.#mounds = openMounds(town.mounds, open);
    for (const sheet of Object.values(this.#mounds)) this.#seen(sheet);
    for (const [name, { fine, rough, far, material }] of cuts) {
      const most = town.props.filter((prop) => prop.name === name).length;
      const sheet = (shape = rough) => new Sheet(shape, material, most);
      this.#props.set(name, {
        fine: this.#seen(sheet(fine)),
        rough: this.#seen(sheet()),
        far: this.#seen(sheet(far)),
        shade: this.#cast(sheet(far)),
      });
    }
    this.slabs = new Slabs(town.panels, yards, walls);
    this.object.add(this.slabs.mesh, this.#flames.mesh);
    const builds = new Map(
      [...cuts].map(([name, { reach, far }]) => [name, { reach, far: !!far }]),
    );
    this.#pick = new Pick({ yards, props: town.props, builds, state, falls, veils, quality });
  }

  static async open(means: Means): Promise<Show> {
    const { town, state, open } = means;
    const cuts = await openProps({ table: propTable(town.props), state, lit: litBy(open) });
    return new Show(means, cuts);
  }

  #seen(sheet: Sheet): Sheet {
    sheet.mesh.receiveShadow = true;
    return this.#held(sheet);
  }

  #cast(sheet: Sheet): Sheet {
    sheet.mesh.castShadow = true;
    sheet.mesh.layers.set(CASTERS);
    return this.#held(sheet);
  }

  #held(sheet: Sheet): Sheet {
    this.#sheets.push(sheet);
    this.object.add(sheet.mesh);
    return sheet;
  }

  gather(sight: Sight): void {
    for (const sheet of this.#sheets) sheet.begin();
    const [walls, boxes, mounds, props] = [this.#walls, this.#boxes, this.#mounds, this.#props];
    this.#flames.show(this.#pick.gather(sight, { walls, boxes, mounds, props }));
    for (const sheet of this.#sheets) sheet.end();
  }
}

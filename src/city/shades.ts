import { positionGeometry, step, vec3 } from "three/tsl";
import { DoubleSide, MeshBasicNodeMaterial } from "three/webgpu";
import { air, f1, f3 } from "#/render/index.ts";
import type { F3 } from "#/render/index.ts";
import { faced } from "./boxes.ts";
import { acrossAt } from "./panel.ts";
import type { PanelTable } from "./panel.ts";
import type { LotState } from "./state.ts";
import { who } from "./table.ts";
import type { Table } from "./table.ts";
import { spun, unspun } from "./tsl.ts";

const caster = (at: F3): MeshBasicNodeMaterial => {
  const m = new MeshBasicNodeMaterial();
  m.positionNode = at;
  m.shadowSide = DoubleSide;
  return m;
};

export function wallShade(table: PanelTable, state: LotState): MeshBasicNodeMaterial {
  const { id, part } = who();
  const { at, turn, size, look, wall, trim } = table.read(id);
  const { x, y } = positionGeometry;
  const across = acrossAt({ at, turn, size, look, wall, trim }, f1(x), f1(y));
  const home = f3(at.xyz.add(spun(turn, f3(vec3(across, y.mul(size.y), 0)))));
  return caster(state.posed(f1(at.w), home, f1(step(1.5, part)), turn).at);
}

export function boxShade(table: Table, state: LotState): MeshBasicNodeMaterial {
  const { id, part } = who();
  const row = table.read(id);
  const [place, turn, size] = [row(0), row(1), row(2)];
  const upper = f1(step(1.5, part));
  const base = state.posed(f1(place.w), f3(place.xyz), upper, turn);
  const { corner } = faced(f3(unspun(base.turn, f3(air.sun)).negate()));
  const home = f3(place.xyz.add(spun(turn, f3(corner.mul(size.xyz)))));
  return caster(state.posed(f1(place.w), home, upper, turn).at);
}

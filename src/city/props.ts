import {
  Discard,
  Fn,
  attribute,
  cameraViewMatrix,
  mix,
  normalGeometry,
  normalize,
  positionGeometry,
  positionWorld,
  step,
  varying,
  vec3,
  vec4,
} from "three/tsl";
import { BufferAttribute, BufferGeometry, Color } from "three/webgpu";
import type { MeshStandardNodeMaterial, Quaternion, Vector3 } from "three/webgpu";
import { coat, loadModel } from "#/cast/index.ts";
import type { Model } from "#/cast/index.ts";
import { f1, f3, f4 } from "#/render/index.ts";
import type { Lit } from "./lamplight.ts";
import type { LotState } from "./state.ts";
import { Table, who } from "./table.ts";
import type { Row } from "./table.ts";
import { faded } from "./tear.ts";
import { spun } from "./tsl.ts";

const SOURCES = {
  "town-gear": ["stairs", "drum", "cooler", "antenna", "vent", "bike", "pine", "shrub"],
  "town-works": ["gas", "wire"],
  "town-ruin": ["heapA", "heapB", "heapC", "heapD", "burst", "stump"],
} as const;
type Source = keyof typeof SOURCES;
export type PropName = (typeof SOURCES)[Source][number];

export interface Prop {
  name: PropName;
  lot: number;
  at: Vector3;
  turn: Quaternion;
  size: number;
  tint: number;
  ruin?: boolean;
}

const color = new Color();
export const propTable = (props: readonly Prop[]): Table =>
  new Table(
    props.map(({ at, turn, size, tint, lot }): Row => {
      color.setHex(tint);
      return [
        [at.x, at.y, at.z, lot],
        [turn.x, turn.y, turn.z, turn.w],
        [color.r, color.g, color.b, size],
      ];
    }),
    3,
  );

function carved(whole: BufferGeometry, bone: number, from: readonly number[]): BufferGeometry {
  const bones = whole.getAttribute("aBone");
  const spots = new Map<number, number>();
  const index: number[] = [];
  const all = whole.index!;
  for (let n = 0; n < all.count; n++) {
    const old = all.getX(n);
    if (bones.getX(old) !== bone) continue;
    const spot = spots.get(old) ?? spots.size;
    spots.set(old, spot);
    index.push(spot);
  }
  const own = new BufferGeometry();
  for (const [name, each] of Object.entries(whole.attributes)) {
    if (name === "aBone") continue;
    const { array, itemSize, normalized } = each as BufferAttribute;
    const values = new (array.constructor as Float32ArrayConstructor)(spots.size * itemSize);
    const shift = name === "position" ? from : [];
    for (const [old, spot] of spots)
      for (let k = 0; k < itemSize; k++)
        values[spot * itemSize + k] = array[old * itemSize + k]! - (shift[k] ?? 0);
    own.setAttribute(name, new BufferAttribute(values, itemSize, normalized));
  }
  own.setIndex(index);
  return own;
}

export interface PropMakers {
  table: Table;
  state: LotState;
  lit: Lit;
}

function propMaterial(model: Model, { table, state, lit }: PropMakers): MeshStandardNodeMaterial {
  const livery = { first: 0xffffff, second: 0xdfe6e8, lamp: 0xffffff };
  const { material: m } = coat(model.decals, model.head.wear, livery);
  const { id, part } = who();
  const row = table.read(id);
  const [place, turn, tone] = [row(0), row(1), row(2)];
  const home = f3(place.xyz.add(spun(turn, f3(positionGeometry.mul(tone.w)))));
  const posed = state.posed(f1(place.w), home, f1(step(1.5, part)), turn);
  const tint = f3(varying(tone.xyz));
  const facing = varying(spun(posed.turn, f3(normalGeometry)));
  const team = attribute<"vec4">("aColor", "vec4").w.mul(4);
  const own = step(0.6, team).mul(step(team, 1.4));
  const veil = f4(varying(state.veiled(f1(place.w))));
  const high = f1(varying(home.y));
  const painted = f3(m.colorNode);
  const glowing = f3(m.emissiveNode);
  const washed = f3(vec3(0).toVar());
  m.colorNode = Fn(() => {
    Discard(faded(high, veil));
    const color = f3(painted.mul(mix(vec3(1), tint, own)).toVar());
    washed.assign(color.mul(lit(f3(positionWorld), f3(normalize(facing)))));
    return color;
  })();
  m.emissiveNode = glowing.add(washed);
  m.positionNode = posed.at;
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(facing, 0)).xyz);
  return m;
}

export interface Cut {
  fine: BufferGeometry;
  rough: BufferGeometry;
  far?: BufferGeometry;
  material: MeshStandardNodeMaterial;
  reach: number;
}

export async function openProps(makers: PropMakers): Promise<Map<PropName, Cut>> {
  const cuts = new Map<PropName, Cut>();
  await Promise.all(
    (Object.keys(SOURCES) as Source[]).map(async (source) => {
      const model = await loadModel(source);
      const material = propMaterial(model, makers);
      const [near, distant] = [model.levels[0]!, model.levels.at(-1)!];
      const shape = (level: BufferGeometry, joint: string): BufferGeometry | undefined => {
        const bone = model.head.joints.findIndex(({ name }) => name === joint);
        return bone < 0 ? undefined : carved(level, bone, model.head.joints[bone]!.at);
      };
      for (const name of SOURCES[source]) {
        const [fine, rough] = [shape(near, name)!, shape(distant, name)!];
        const far = shape(distant, name + "-far");
        fine.computeBoundingSphere();
        const reach = fine.boundingSphere!.radius;
        cuts.set(name, { fine, rough, ...(far ? { far } : {}), material, reach });
      }
    }),
  );
  return cuts;
}

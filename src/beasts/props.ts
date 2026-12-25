import { BufferAttribute, BufferGeometry, Matrix4 } from "three/webgpu";
import type { Material } from "three/webgpu";
import { coat, LIVERY, loadModel, modelOf } from "#/cast/index.ts";
import type { Model } from "#/cast/index.ts";

export const PROPS = [
  "futo-shot",
  "kanjo-shot",
  "kanjo-coach",
  "futo-scrap",
  "kanjo-scrap",
  "kaitai-scrap",
  "town-scrap",
] as const;
export type PropName = (typeof PROPS)[number];

export interface Kind {
  shape: BufferGeometry;
  rough: BufferGeometry;
  home: Matrix4;
}

export interface Prop {
  kinds: readonly Kind[];
  material: Material;
}

function only(level: BufferGeometry, joint: number): BufferGeometry {
  const bone = level.getAttribute("aBone");
  const own = Uint32Array.from(level.getIndex()!.array).filter((at) => bone.getX(at) === joint);
  const part = new BufferGeometry();
  for (const [name, each] of Object.entries(level.attributes)) part.setAttribute(name, each);
  return part.setIndex(new BufferAttribute(own, 1));
}

function kindsOf({ head, levels }: Model): Kind[] {
  const [fine, coarse] = [levels[0]!, levels.at(-1)!];
  const kinds = head.joints.flatMap(({ parent, at: [x, y, z] }, joint) =>
    parent === 0
      ? {
          shape: only(fine, joint),
          rough: only(coarse, joint),
          home: new Matrix4().makeTranslation(-x, -y, -z),
        }
      : [],
  );
  return kinds.length ? kinds : [{ shape: fine, rough: coarse, home: new Matrix4() }];
}

const made = new Map<string, Prop>();

export function propOf(name: PropName, foe: boolean): Prop {
  const key = name + (foe ? "!" : "");
  const old = made.get(key);
  if (old) return old;
  const model = modelOf(name);
  const { decals, head } = model;
  const { material } = coat(decals, head.wear, LIVERY[foe ? "foe" : "friend"], { backlit: true });
  const prop = { kinds: kindsOf(model), material };
  made.set(key, prop);
  return prop;
}

export async function loadProps(): Promise<void> {
  await Promise.all(PROPS.map(loadModel));
}

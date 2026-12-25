import type { BufferGeometry, Material } from "three/webgpu";
import { coat, LIVERY, loadModel, modelOf } from "#/cast/index.ts";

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

export interface Prop {
  shape: BufferGeometry;
  rough: BufferGeometry;
  material: Material;
}

const made = new Map<string, Prop>();

export function propOf(name: PropName, foe: boolean): Prop {
  const key = name + (foe ? "!" : "");
  const old = made.get(key);
  if (old) return old;
  const { levels, decals, head } = modelOf(name);
  const { material } = coat(decals, head.wear, LIVERY[foe ? "foe" : "friend"], { backlit: true });
  const prop = { shape: levels[0]!, rough: levels.at(-1)!, material };
  made.set(key, prop);
  return prop;
}

export async function loadProps(): Promise<void> {
  await Promise.all(PROPS.map(loadModel));
}

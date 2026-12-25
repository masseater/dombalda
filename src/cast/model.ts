import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  LinearFilter,
  LinearMipmapLinearFilter,
  SRGBColorSpace,
} from "three/webgpu";
import type { Texture } from "three/webgpu";
import { drawSheet, lettered } from "#/label/index.ts";
import type { Sheet } from "#/label/index.ts";
import { TEAMS, unpack } from "#/parcel/index.ts";
import type { Bulk, Head } from "#/parcel/index.ts";
import { Depot } from "./depot.ts";

export interface Model {
  head: Head;
  levels: BufferGeometry[];
  decals: Texture;
  wide: number;
  depot: () => Depot;
}

const word = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 65535);

function shapeOf({ tints }: Head, bulk: Bulk): BufferGeometry {
  const { verts, tint, ao, ridge, tone, uv } = bulk;
  const colors = tints.map(({ color, team }) => {
    const { r, g, b } = new Color(color);
    return [word(r), word(g), word(b), word(TEAMS.indexOf(team) / 4)];
  });
  const surfs = tints.map(({ rough, metal, glow }) =>
    [rough, metal, glow / 4].map((v) => Math.round(Math.min(1, v) * 255)),
  );
  const [color, surf, look] = [
    new Uint16Array(verts * 4),
    new Uint8Array(verts * 4),
    new Uint16Array(verts * 4),
  ];
  for (let i = 0; i < verts; i++) {
    color.set(colors[tint[i]!]!, i * 4);
    surf.set(surfs[tint[i]!]!, i * 4);
    surf[i * 4 + 3] = tone[i]!;
    look[i * 4] = ao[i]! * 257;
    look[i * 4 + 1] = ridge[i]! * 257;
    look[i * 4 + 2] = uv[i * 2]!;
    look[i * 4 + 3] = uv[i * 2 + 1]!;
  }
  const facing = new BufferAttribute(bulk.normal, 4, true);
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(bulk.position, 3));
  g.setAttribute("normal", facing);
  g.setAttribute("aShine", facing);
  g.setAttribute("aColor", new BufferAttribute(color, 4, true));
  g.setAttribute("aSurf", new BufferAttribute(surf, 4, true));
  g.setAttribute("aLook", new BufferAttribute(look, 4, true));
  g.setAttribute("aBone", new BufferAttribute(bulk.bone, 1));
  g.setIndex(new BufferAttribute(bulk.index, 1));
  return g;
}

function decalsOf(sheet: Sheet): Texture {
  const canvas = new OffscreenCanvas(sheet.size, sheet.size);
  drawSheet(sheet, canvas.getContext("2d", { willReadFrequently: true })!);
  const t = new CanvasTexture(canvas as unknown as HTMLCanvasElement);
  t.flipY = false;
  t.premultiplyAlpha = true;
  t.colorSpace = SRGBColorSpace;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  return t;
}

const loads = new Map<string, Promise<Model>>();
const done = new Map<string, Model>();

async function fetched(name: string): Promise<Model> {
  const url = `${import.meta.env.BASE_URL}forged/${name}.bin`;
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url} ${answer.status}`);
  const { head, levels } = await unpack(new Uint8Array(await answer.arrayBuffer()));
  await lettered(head.sheet.labels);
  const shapes = levels.map((bulk) => shapeOf(head, bulk));
  const wide = 65535 * Math.hypot(...head.step) * 0.75;
  let laid: Depot | undefined;
  const depot = () =>
    (laid ??= new Depot(
      shapes.at(-1)!,
      head.joints.map(({ parent }) => parent),
    ));
  const model = { head, levels: shapes, decals: decalsOf(head.sheet), wide, depot };
  done.set(name, model);
  return model;
}

export async function loadModel(name: string): Promise<Model> {
  const old = loads.get(name);
  if (old) return await old;
  const load = fetched(name);
  loads.set(name, load);
  return await load;
}

export function modelOf(name: string): Model {
  const model = done.get(name);
  if (!model) throw new Error(`${name} をまだ読み込んでいない`);
  return model;
}

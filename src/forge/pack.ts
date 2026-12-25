import { gzipSync } from "node:zlib";
import { MeshoptEncoder } from "meshoptimizer";
import { layout } from "#/label/index.ts";
import type { Sheet } from "#/label/index.ts";
import { STRIDE } from "#/parcel/index.ts";
import type { Head, Lump, Tint } from "#/parcel/index.ts";
import type { Blueprint } from "./blueprint.ts";
import type { Piece } from "./piece.ts";

export interface Shaded {
  piece: Piece;
  ao: readonly number[];
  shine: readonly number[];
}

const byte = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255);

function folded(x: number, y: number, z: number): [number, number] {
  const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  const [u, v] = [x / s, y / s];
  if (z >= 0) return [u, v];
  return [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)];
}

function rowsOf(
  { piece, ao, shine }: Shaded,
  { spots, size }: Sheet,
  lo: readonly number[],
  step: readonly number[],
): Uint8Array {
  const rows = new Uint8Array(piece.count * STRIDE);
  const view = new DataView(rows.buffer);
  for (let i = 0; i < piece.count; i++) {
    const at = i * STRIDE;
    for (let k = 0; k < 3; k++)
      view.setUint16(at + k * 2, Math.round((piece.pos[i * 3 + k]! - lo[k]!) / step[k]!), true);
    rows[at + 6] = piece.bone[i]!;
    rows[at + 7] = piece.paint[i]!;
    const [u, v] = folded(piece.nor[i * 3]!, piece.nor[i * 3 + 1]!, piece.nor[i * 3 + 2]!);
    view.setInt16(at + 8, Math.round(u * 1023) * 32, true);
    view.setInt16(at + 10, Math.round(v * 1023) * 32, true);
    rows[at + 12] = byte(ao[i]!) & 0xfc;
    rows[at + 13] = byte(piece.ridge[i]!) & 0xf0;
    rows[at + 14] = byte(piece.tone[i]!) & 0xf0;
    rows[at + 15] = shine[i] ?? 0;
    const label = piece.label[i]!;
    if (!label) continue;
    const { x, y, w, h } = spots[label - 1]!;
    view.setUint16(at + 16, Math.round(((x + w * piece.uv[i * 2]!) / size) * 65535), true);
    view.setUint16(
      at + 18,
      Math.round(((y + h * (1 - piece.uv[i * 2 + 1]!)) / size) * 65535),
      true,
    );
  }
  return rows;
}

export async function pack(levels: readonly { plan: Blueprint; shaded: Shaded }[]): Promise<{
  file: Uint8Array;
  head: Head;
}> {
  await MeshoptEncoder.ready;
  const { plan } = levels[0]!;
  const bounds = levels.map(({ shaded }) => shaded.piece.bounds());
  const lo = [0, 1, 2].map((k) => Math.min(...bounds.map((each) => each.lo[k]!)));
  const hi = [0, 1, 2].map((k) => Math.max(...bounds.map((each) => each.hi[k]!)));
  const step = lo.map((v, k) => (hi[k]! - v) / 65535 || 1e-6);
  const { paints, labels } = plan.kit;
  if (paints.length > 255) throw new Error("塗りが 255 色を超えた");
  const sheet = layout(labels);
  const chunks: Uint8Array[] = [];
  let size = 0;
  const put = (chunk: Uint8Array): [number, number] => {
    chunks.push(chunk);
    size += chunk.length;
    return [size - chunk.length, chunk.length];
  };
  const lumps = levels.map(({ shaded }): Lump => {
    const rows = rowsOf(shaded, sheet, lo, step);
    const index = Uint32Array.from(shaded.piece.idx);
    const [remap, unique] = MeshoptEncoder.reorderMesh(index, true, true);
    const sorted = new Uint8Array(unique * STRIDE);
    for (let i = 0; i < shaded.piece.count; i++)
      if (remap[i]! < unique)
        sorted.set(rows.subarray(i * STRIDE, (i + 1) * STRIDE), remap[i]! * STRIDE);
    const a = put(MeshoptEncoder.encodeVertexBuffer(sorted, unique, STRIDE));
    const b = put(MeshoptEncoder.encodeIndexBuffer(new Uint8Array(index.buffer), index.length, 4));
    return { verts: unique, tris: index.length / 3, at: [...a, ...b] };
  });
  const names = plan.joints.map((joint) => joint.name);
  const head: Head = {
    id: plan.id,
    joints: plan.joints.map(({ name, parent, at }) => ({
      name,
      parent: parent === null ? -1 : names.indexOf(parent),
      at,
    })),
    spots: Object.fromEntries(
      Object.entries(plan.spots).map(([name, { bone, at }]) => [
        name,
        { bone: names.indexOf(bone), at },
      ]),
    ),
    stages: plan.stages.map((bones) => bones.map((bone) => names.indexOf(bone))),
    tints: paints.map(({ color, rough = 0.6, metal = 0, glow = 0, team = "none" }): Tint => ({
      color,
      rough,
      metal,
      glow,
      team,
    })),
    sheet,
    wear: plan.wear,
    lit: plan.lit,
    lo: lo as unknown as Head["lo"],
    step: step as unknown as Head["step"],
    levels: lumps,
  };
  const text = new TextEncoder().encode(JSON.stringify(head));
  const long = new Uint8Array(4);
  new DataView(long.buffer).setUint32(0, text.length, true);
  return { file: gzipSync(Buffer.concat([long, text, ...chunks]), { level: 9 }), head };
}

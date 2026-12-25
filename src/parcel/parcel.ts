import { MeshoptDecoder } from "meshoptimizer/decoder";
import type { Sheet } from "#/label/index.ts";

export type V3 = readonly [number, number, number];

export const TEAMS = ["none", "first", "second", "lamp", "third"] as const;
export type Team = (typeof TEAMS)[number];

export interface Tint {
  color: number;
  rough: number;
  metal: number;
  glow: number;
  team: Team;
}

export interface Lump {
  verts: number;
  tris: number;
  at: readonly [number, number, number, number];
}

export interface Head {
  id: string;
  joints: { name: string; parent: number; at: V3 }[];
  spots: Record<string, { bone: number; at: V3 }>;
  stages: number[][];
  tints: Tint[];
  sheet: Sheet;
  wear: number;
  lit?: boolean;
  lo: V3;
  step: V3;
  levels: Lump[];
}

export interface Bulk {
  verts: number;
  position: Float32Array;
  normal: Int16Array;
  bone: Uint32Array;
  tint: Uint8Array;
  ao: Uint8Array;
  ridge: Uint8Array;
  tone: Uint8Array;
  uv: Uint16Array;
  index: Uint32Array;
}

export interface Parcel {
  head: Head;
  levels: Bulk[];
}

export const STRIDE = 20;

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream();
  const body = stream.pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(body).arrayBuffer());
}

function bulkOf({ lo, step }: Head, body: Uint8Array, lump: Lump): Bulk {
  const { verts, tris, at } = lump;
  const rows = new Uint8Array(verts * STRIDE);
  MeshoptDecoder.decodeVertexBuffer(rows, verts, STRIDE, body.subarray(at[0], at[0] + at[1]));
  const index = new Uint8Array(tris * 12);
  MeshoptDecoder.decodeIndexBuffer(index, tris * 3, 4, body.subarray(at[2], at[2] + at[3]));
  const [words, signed] = [new Uint16Array(rows.buffer), new Int16Array(rows.buffer)];
  const bulk: Bulk = {
    verts,
    position: new Float32Array(verts * 3),
    normal: new Int16Array(verts * 4),
    bone: new Uint32Array(verts),
    tint: new Uint8Array(verts),
    ao: new Uint8Array(verts),
    ridge: new Uint8Array(verts),
    tone: new Uint8Array(verts),
    uv: new Uint16Array(verts * 2),
    index: new Uint32Array(index.buffer),
  };
  for (let i = 0; i < verts; i++) {
    const [byte, word] = [i * STRIDE, (i * STRIDE) / 2];
    for (let k = 0; k < 3; k++) bulk.position[i * 3 + k] = lo[k]! + words[word + k]! * step[k]!;
    bulk.bone[i] = rows[byte + 6]!;
    bulk.tint[i] = rows[byte + 7]!;
    let [x, y] = [signed[word + 4]! / 32736, signed[word + 5]! / 32736];
    const z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0)
      [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
    const long = 32767 / Math.sqrt(x * x + y * y + z * z);
    bulk.normal.set([x * long, y * long, z * long, rows[byte + 15]! * 128], i * 4);
    bulk.ao[i] = rows[byte + 12]!;
    bulk.ridge[i] = rows[byte + 13]!;
    bulk.tone[i] = rows[byte + 14]!;
    bulk.uv.set([words[word + 8]!, words[word + 9]!], i * 2);
  }
  return bulk;
}

export async function unpack(file: Uint8Array): Promise<Parcel> {
  await MeshoptDecoder.ready;
  const raw = await inflate(file);
  const size = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + size))) as Head;
  const body = raw.subarray(4 + size);
  return { head, levels: head.levels.map((lump) => bulkOf(head, body, lump)) };
}

import { attribute, int, ivec2, mod, textureLoad } from "three/tsl";
import {
  DataTexture,
  DynamicDrawUsage,
  FloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  NearestFilter,
  RGBAFormat,
} from "three/webgpu";
import type { BufferGeometry, Material } from "three/webgpu";
import { f1, f4 } from "#/render/index.ts";
import type { F1, F4 } from "#/render/index.ts";

const ACROSS = 256;
export const PART = 65536;

export type Row = readonly (readonly [number, number, number, number])[];

export class Table {
  readonly #texture: DataTexture;
  readonly #texels: number;

  constructor(rows: readonly Row[], texels: number) {
    this.#texels = texels;
    const high = Math.max(1, Math.ceil(rows.length / ACROSS));
    const data = new Float32Array(ACROSS * texels * high * 4);
    rows.forEach((row, n) => row.forEach((four, k) => data.set(four, (n * texels + k) * 4)));
    this.#texture = new DataTexture(data, ACROSS * texels, high, RGBAFormat, FloatType);
    this.#texture.magFilter = this.#texture.minFilter = NearestFilter;
    this.#texture.needsUpdate = true;
  }

  read(id: F1): (n: number) => F4 {
    const column = int(mod(id, ACROSS)).mul(this.#texels);
    const row = int(id.div(ACROSS));
    return (n) => f4(f4(textureLoad(this.#texture, ivec2(column.add(n), row))).toVar());
  }
}

export interface Who {
  id: F1;
  part: F1;
}

export function who(): Who {
  const all = f1(attribute("aWho", "float"));
  return { id: f1(mod(all, PART)), part: f1(all.div(PART).floor()) };
}

export class Sheet {
  readonly mesh: Mesh;
  readonly #ids: Float32Array;
  readonly #attribute: InstancedBufferAttribute;
  readonly #geometry = new InstancedBufferGeometry();
  #count = 0;

  constructor(shape: BufferGeometry, material: Material, most: number) {
    this.#ids = new Float32Array(most);
    this.#attribute = new InstancedBufferAttribute(this.#ids, 1);
    this.#attribute.setUsage(DynamicDrawUsage);
    this.#geometry.setIndex(shape.index);
    for (const [name, each] of Object.entries(shape.attributes))
      this.#geometry.setAttribute(name, each);
    this.#geometry.setAttribute("aWho", this.#attribute);
    this.#geometry.instanceCount = 0;
    this.mesh = new Mesh(this.#geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  begin(): void {
    this.#count = 0;
  }

  push(id: number): void {
    if (this.#count < this.#ids.length) this.#ids[this.#count++] = id;
  }

  end(): void {
    const count = this.#count;
    if (count) {
      this.#attribute.clearUpdateRanges();
      this.#attribute.addUpdateRange(0, count);
      this.#attribute.needsUpdate = true;
    }
    this.#geometry.instanceCount = count;
    this.mesh.visible = count > 0;
  }

  show(ids: readonly number[]): void {
    this.begin();
    for (const id of ids) this.push(id);
    this.end();
  }
}

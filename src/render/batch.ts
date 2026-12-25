import { attribute, cameraWorldMatrix, cos, mrt, positionGeometry, sin, vec4 } from "three/tsl";
import {
  AddEquation,
  BufferAttribute,
  CustomBlending,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshBasicNodeMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
} from "three/webgpu";
import { f3, f4, type F3, type F4 } from "./node.ts";

export const silent = () => mrt({ normal: vec4(0, 0, 0, 0) });

export function shining(): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    forceSinglePass: true,
    fog: false,
  });
  m.blending = CustomBlending;
  m.blendEquation = AddEquation;
  m.blendSrc = OneFactor;
  m.blendDst = OneMinusSrcAlphaFactor;
  m.mrtNode = silent();
  return m;
}

export class Batch {
  readonly max: number;
  readonly mesh: Mesh;
  readonly geometry = new InstancedBufferGeometry();
  readonly rows: Float32Array[];
  private readonly attrs: InstancedBufferAttribute[];
  count = 0;

  constructor(
    max: number,
    width: number,
    position: readonly number[],
    index: readonly number[],
    order: number,
  ) {
    this.max = max;
    this.geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
    this.geometry.setIndex(index as number[]);
    this.rows = Array.from({ length: width }, () => new Float32Array(max * 4));
    this.attrs = this.rows.map((d, i) => {
      const a = new InstancedBufferAttribute(d, 4);
      a.setUsage(DynamicDrawUsage);
      this.geometry.setAttribute(`i${i}`, a);
      return a;
    });
    this.geometry.instanceCount = 0;
    this.mesh = new Mesh(this.geometry, shining());
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.mesh.visible = false;
  }

  get material(): MeshBasicNodeMaterial {
    return this.mesh.material as MeshBasicNodeMaterial;
  }

  row(i: number): F4 {
    return f4(attribute(`i${i}`, "vec4"));
  }

  begin(): void {
    this.count = 0;
  }

  put(...values: readonly (readonly [number, number, number, number])[]): void {
    if (this.count >= this.max) return;
    const j = this.count++ * 4;
    for (let i = 0; i < values.length; i++) {
      const d = this.rows[i]!,
        v = values[i]!;
      d[j] = v[0];
      d[j + 1] = v[1];
      d[j + 2] = v[2];
      d[j + 3] = v[3];
    }
  }

  end(): void {
    if (this.count)
      for (const a of this.attrs) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, this.count * 4);
        a.needsUpdate = true;
      }
    this.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
  }
}

const QUAD = {
  position: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0],
  index: [0, 1, 2, 0, 2, 3],
} as const;

export function billboard(limit: number, order: number, width = 4) {
  const batch = new Batch(limit, width, QUAD.position, QUAD.index, order);
  const rows = [batch.row(0), batch.row(1), batch.row(2), batch.row(3)] as const;
  const world = cameraWorldMatrix as unknown as { element(i: number): F4 };
  const axes: [F3, F3, F3] = [
    f3(world.element(0).xyz),
    f3(world.element(1).xyz),
    f3(world.element(2).xyz),
  ];
  return {
    batch,
    rows,
    axes,
    corner: positionGeometry.xy,
    spin: [cos(rows[2].y), sin(rows[2].y)] as const,
  };
}

export interface Fleeting {
  age: number;
  life: number;
  delay: number;
}

export function elapse<T extends Fleeting>(list: T[], step: (s: T) => void): void {
  let n = 0;
  for (const s of list) {
    if (s.delay > 0) s.delay--;
    else if (++s.age < s.life) step(s);
    else continue;
    list[n++] = s;
  }
  list.length = n;
}

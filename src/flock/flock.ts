import { attribute, float, mix, smoothstep, vec3 } from "three/tsl";
import {
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  MeshBasicNodeMaterial,
} from "three/webgpu";
import type { Matrix4 } from "three/webgpu";
import { CAMPS, f1, f3, f4, flat, lit, paints } from "#/gloss/index.ts";
import { geometryOf } from "#/mold/index.ts";
import type { Cast } from "#/mold/index.ts";
import type { Camp } from "#/rules/index.ts";

function made(): MeshBasicNodeMaterial {
  const tag = f4(attribute("tag", "vec4"));
  const { raw, done, shine, dyed } = paints();
  const camp = mix(
    mix(flat(CAMPS[0]), flat(CAMPS[1]), tag.x.clamp(0, 1)),
    flat(CAMPS[2]),
    tag.x.sub(1).clamp(0, 1),
  );
  const meat = mix(mix(raw, done, tag.y), vec3(0.07, 0.035, 0.018), tag.w.mul(0.7));
  const material = new MeshBasicNodeMaterial();
  material.colorNode = mix(
    lit({
      tint: f3(mix(meat, camp, dyed)),
      shine: f1(shine),
      blur: f1(mix(3, 0.35, shine.mul(3).clamp(0, 1))),
      fluff: f1(float(1).sub(smoothstep(0, 0.05, shine))),
    }),
    vec3(1, 0.98, 0.9),
    tag.z.mul(0.7),
  );
  material.side = DoubleSide;
  return material;
}

let shared: MeshBasicNodeMaterial | undefined;

export class Flock {
  readonly mesh: InstancedMesh;
  readonly #tags: InstancedBufferAttribute;
  readonly #most: number;

  constructor(cast: Cast, most: number) {
    shared ??= made();
    this.#most = most;
    this.#tags = new InstancedBufferAttribute(new Float32Array(most * 4), 4);
    this.#tags.setUsage(DynamicDrawUsage);
    const geometry = geometryOf(cast);
    geometry.setAttribute("tag", this.#tags);
    this.mesh = new InstancedMesh(geometry, shared, most);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  begin(): void {
    this.mesh.count = 0;
  }

  add(matrix: Matrix4, side: Camp, done = 0, flash = 0, char = 0): void {
    const at = this.mesh.count;
    if (at >= this.#most) return;
    this.mesh.setMatrixAt(at, matrix);
    this.#tags.setXYZW(at, side, done, flash, char);
    this.mesh.count = at + 1;
  }

  end(): void {
    const { count, instanceMatrix } = this.mesh;
    this.mesh.visible = count > 0;
    if (count === 0) return;
    instanceMatrix.clearUpdateRanges();
    instanceMatrix.addUpdateRange(0, count * 16);
    instanceMatrix.needsUpdate = true;
    this.#tags.clearUpdateRanges();
    this.#tags.addUpdateRange(0, count * 4);
    this.#tags.needsUpdate = true;
  }
}

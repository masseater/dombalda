import { abs, attribute, instancedDynamicBufferAttribute, mix, normalWorld, vec3 } from "three/tsl";
import {
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  MeshBasicNodeMaterial,
} from "three/webgpu";
import type { Matrix4 } from "three/webgpu";
import { either, f1, f3, f4, flat, lit, paintOf } from "#/gloss/index.ts";
import { geometryOf } from "#/mold/index.ts";
import type { Cast } from "#/mold/index.ts";
import type { Paint } from "#/gloss/index.ts";
import type { Camp } from "#/rules/index.ts";

const CLOTHS: readonly [Paint, Paint] = [paintOf(0xd6241a), paintOf(0xfbf7ea)];
export const SOUPS: readonly [Paint, Paint] = [paintOf(0xe23d1f), paintOf(0xf8efd6)];

export class Flock {
  readonly mesh: InstancedMesh;
  readonly #tags: InstancedBufferAttribute;
  readonly #most: number;

  constructor(cast: Cast, most: number, tints: readonly [Paint, Paint] = CLOTHS) {
    this.#most = most;
    this.#tags = new InstancedBufferAttribute(new Float32Array(most * 4), 4);
    this.#tags.setUsage(DynamicDrawUsage);
    const tag = f4(instancedDynamicBufferAttribute(this.#tags, "vec4"));
    const shine = f1(attribute("shine", "float"));
    const cloth = shine.lessThan(0);
    const band = mix(flat(tints[0]), flat(tints[1]), tag.x);
    const meat = mix(attribute("raw", "vec3"), attribute("done", "vec3"), tag.y);
    const material = new MeshBasicNodeMaterial();
    material.colorNode = mix(
      lit({
        tint: f3(mix(meat, band, either(cloth, 1, 0))),
        normal: f3(normalWorld),
        shine: f1(abs(shine)),
        blur: f1(either(abs(shine).lessThan(0.3), 3, 0.4)),
      }),
      vec3(1, 0.98, 0.9),
      tag.z.mul(0.7),
    );
    material.side = DoubleSide;
    this.mesh = new InstancedMesh(geometryOf(cast), material, most);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  begin(): void {
    this.mesh.count = 0;
  }

  add(matrix: Matrix4, side: Camp, done = 0, flash = 0): void {
    const at = this.mesh.count;
    if (at >= this.#most) return;
    this.mesh.setMatrixAt(at, matrix);
    this.#tags.setXYZW(at, Math.min(side, 1), done, flash, 0);
    this.mesh.count = at + 1;
  }

  end(): void {
    this.mesh.visible = this.mesh.count > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.#tags.needsUpdate = true;
  }
}

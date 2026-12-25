import {
  abs,
  dot,
  float,
  floor,
  fract,
  fwidth,
  length,
  max,
  mix,
  normalize,
  normalWorld,
  positionWorld,
  smoothstep,
  vec3,
} from "three/tsl";
import { BufferAttribute, BufferGeometry, DoubleSide, MeshBasicNodeMaterial } from "three/webgpu";
import { f1, f3, flat, paintOf, paints } from "#/gloss/index.ts";
import type { F1, F3, Paint } from "#/gloss/index.ts";
import { plain } from "#/mold/index.ts";
import type { Coat, Point } from "#/mold/index.ts";

export interface Glow {
  at: Point;
  paint: Paint;
  reach: number;
}

function litBy(glows: readonly Glow[]): F3 {
  const normal = normalize(normalWorld);
  return f3(
    glows
      .map(({ at, paint, reach }) => {
        const toward = vec3(...at).sub(positionWorld);
        const far = length(toward);
        const face = max(dot(normal, toward.div(far)), 0)
          .mul(0.86)
          .add(0.14);
        const near = float(1).sub(far.div(reach)).clamp(0, 1);
        return flat(paint).mul(face).mul(near.mul(near));
      })
      .reduce((sum, each) => sum.add(each), vec3(0.032, 0.028, 0.023)),
  );
}

export function murky(glows: readonly Glow[]): MeshBasicNodeMaterial {
  const { raw, loose } = paints();
  const material = new MeshBasicNodeMaterial();
  material.colorNode = raw.mul(mix(litBy(glows), vec3(1, 1, 1), loose));
  material.side = DoubleSide;
  return material;
}

export function seam(value: F1, pitch: number, thick: number): F1 {
  const at = abs(fract(value.div(pitch)).sub(0.5)).mul(pitch);
  const soft = fwidth(value).mul(0.8).add(0.02);
  const edge = pitch / 2 - thick;
  const strength = float(thick).div(soft.add(thick));
  return f1(smoothstep(float(edge).sub(soft), float(edge).add(soft), at).mul(strength));
}

export function checked(x: F1, z: F1, pitch: number): F1 {
  return f1(
    fract(
      floor(x.div(pitch))
        .add(floor(z.div(pitch)))
        .mul(0.5),
    ).mul(2),
  );
}

export interface Wall {
  from: Point;
  right: Point;
  up: Point;
}

export function walls(
  list: readonly Wall[],
  glows: readonly Glow[],
  paint: F3,
): {
  shape: BufferGeometry;
  material: MeshBasicNodeMaterial;
} {
  const points: number[] = [];
  const normals: number[] = [];
  const faces: number[] = [];
  list.forEach(({ from, right, up }, at) => {
    const normal = [
      right[1] * up[2] - right[2] * up[1],
      right[2] * up[0] - right[0] * up[2],
      right[0] * up[1] - right[1] * up[0],
    ];
    const size = Math.hypot(...normal);
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ] as const) {
      points.push(...from.map((each, axis) => each + right[axis]! * u + up[axis]! * v));
      normals.push(...normal.map((each) => each / size));
    }
    faces.push(...[0, 1, 2, 1, 3, 2].map((corner) => at * 4 + corner));
  });
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  shape.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  shape.setIndex(faces);
  shape.computeBoundingSphere();
  const material = new MeshBasicNodeMaterial();
  material.colorNode = paint.mul(litBy(glows));
  return { shape, material };
}

export function bright(hex: number): Coat {
  return { ...plain(hex, 0.4), loose: 1 };
}

export function dull(hex: number): () => Coat {
  return () => plain(hex, 0.4);
}

export function hue(hex: number): F3 {
  return flat(paintOf(hex));
}

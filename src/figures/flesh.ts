import {
  abs,
  attribute,
  cos,
  dot,
  faceDirection,
  float,
  Fn,
  max,
  mix,
  modelWorldMatrix,
  normalGeometry,
  normalize,
  positionGeometry,
  sin,
  sqrt,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { Color, DoubleSide, Mesh, MeshBasicNodeMaterial, Vector2 } from "three/webgpu";
import type { BufferGeometry, Object3D } from "three/webgpu";
import { either, f1, f3, lit, paintOf } from "#/gloss/index.ts";
import { geometryOf } from "#/mold/index.ts";
import type { Cast } from "#/mold/index.ts";
import type { Side } from "#/rules/index.ts";

export interface Flesh {
  bend: Vector2;
  pivot: number;
  done: number;
  char: number;
  flash: number;
  band: Color;
}

export const BANDS: readonly [Color, Color] = [
  new Color(...paintOf(0xd6241a)),
  new Color(...paintOf(0xfbf7ea)),
];

export function fleshFor(side: Side, pivot = 0): Flesh {
  return { bend: new Vector2(), pivot, done: 0, char: 0, flash: 0, band: BANDS[side].clone() };
}

const of = (object: Object3D | null | undefined) => object!.userData.flesh as Flesh;

function made(): MeshBasicNodeMaterial {
  const bend = uniform(new Vector2()).onObjectUpdate(({ object }) => of(object).bend);
  const pivot = uniform(0).onObjectUpdate(({ object }) => of(object).pivot);
  const done = uniform(0).onObjectUpdate(({ object }) => of(object).done);
  const char = uniform(0).onObjectUpdate(({ object }) => of(object).char);
  const flash = uniform(0).onObjectUpdate(({ object }) => of(object).flash);
  const band = uniform(new Color()).onObjectUpdate(({ object }) => of(object).band);
  const bent = bend.add(vec2(0.002, 0));
  const k = f1(max(sqrt(dot(bent, bent)), 0.0005));
  const dir = bent.div(k);
  const across = vec2(dir.y.negate(), dir.x);
  const angle = f1(positionGeometry.y.sub(pivot).mul(k));
  const bentNormal = Fn(() => {
    const u = dot(normalGeometry.xz, dir);
    const w = dot(normalGeometry.xz, across);
    const out = u.mul(cos(angle)).add(normalGeometry.y.mul(sin(angle)));
    const up = normalGeometry.y.mul(cos(angle)).sub(u.mul(sin(angle)));
    const flatly = dir.mul(out).add(across.mul(w));
    return vec3(flatly.x, up, flatly.y);
  })();
  const material = new MeshBasicNodeMaterial();
  material.positionNode = Fn(() => {
    const u = dot(positionGeometry.xz, dir);
    const w = dot(positionGeometry.xz, across);
    const out = float(1)
      .sub(cos(angle))
      .div(k)
      .add(u.mul(cos(angle)));
    const up = sin(angle)
      .div(k)
      .sub(u.mul(sin(angle)))
      .add(pivot);
    const flatly = dir.mul(out).add(across.mul(w));
    return vec3(flatly.x, up, flatly.y);
  })();
  const normal = f3(
    normalize(modelWorldMatrix.mul(vec4(varying(bentNormal), 0)).xyz).mul(faceDirection),
  );
  const raw = attribute("raw", "vec3");
  const cooked = attribute("done", "vec3");
  const shine = f1(attribute("shine", "float"));
  const cloth = shine.lessThan(0);
  const meat = mix(mix(raw, cooked, done), vec3(0.09, 0.045, 0.02), char.mul(0.62));
  const tint = f3(mix(meat, band, either(cloth, 1, 0)));
  const light = lit({
    tint,
    normal,
    shine: f1(either(cloth, shine.negate(), shine.mul(done.mul(0.5).add(0.62)))),
    blur: f1(either(abs(shine).lessThan(0.3), 3, 0.3)),
  });
  material.colorNode = mix(light, vec3(1, 0.98, 0.9), flash.mul(0.75));
  material.side = DoubleSide;
  return material;
}

let shared: MeshBasicNodeMaterial | undefined;

export function fleshed(shape: Cast | BufferGeometry, flesh: Flesh): Mesh {
  shared ??= made();
  const mesh = new Mesh("points" in shape ? geometryOf(shape) : shape, shared);
  mesh.userData.flesh = flesh;
  mesh.frustumCulled = false;
  return mesh;
}

import {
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
  smoothstep,
  sqrt,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { Color, Mesh, Vector4 } from "three/webgpu";
import type { BufferGeometry, MeshBasicNodeMaterial, Object3D } from "three/webgpu";
import { CAMPS, f1, f3, lit, paints, seen, sprayed } from "#/gloss/index.ts";
import type { Side } from "#/rules/index.ts";

export class Tone {
  readonly mix = new Vector4();
  readonly band: Color;

  constructor(side: Side) {
    this.band = new Color(...CAMPS[side]);
  }

  set(done: number, char: number, flash: number): void {
    this.mix.set(done, char, flash, 0);
  }
}

export class Flesh {
  readonly tone: Tone;
  readonly bend: Vector4;
  readonly flow = new Vector4();

  constructor(tone: Tone, pivot = 0) {
    this.tone = tone;
    this.bend = new Vector4(0, 0, pivot, 0);
  }

  lean(x: number, z: number): void {
    this.bend.x = x;
    this.bend.y = z;
  }
}

const of = (object: Object3D | null | undefined) => object!.userData.flesh as Flesh;

function made(): MeshBasicNodeMaterial {
  const bend = uniform(new Vector4()).onObjectUpdate(({ object }) => of(object).bend);
  const flow = uniform(new Vector4()).onObjectUpdate(({ object }) => of(object).flow);
  const tone = uniform(new Vector4()).onObjectUpdate(({ object }) => of(object).tone.mix);
  const band = uniform(new Color()).onObjectUpdate(({ object }) => of(object).tone.band);
  const coat = paints();

  const free = coat.loose.mul(coat.loose);
  const flutter = sin(
    bend.w.mul(2.1).add(positionGeometry.y.mul(2.3)).add(positionGeometry.x.mul(3.1)),
  );
  const rest = f3(
    positionGeometry
      .add(flow.xyz.mul(free))
      .add(vec3(0, flutter.mul(0.07), flutter.mul(0.16)).mul(free))
      .add(normalGeometry.mul(coat.beat).mul(flow.w)),
  );

  const lean = bend.xy.add(vec2(0.002, 0));
  const k = f1(max(sqrt(dot(lean, lean)), 0.0005));
  const dir = lean.div(k);
  const across = vec2(dir.y.negate(), dir.x);
  const pivot = bend.z;
  const angle = f1(rest.y.sub(pivot).mul(k));
  const bentNormal = Fn(() => {
    const u = dot(normalGeometry.xz, dir);
    const w = dot(normalGeometry.xz, across);
    const out = u.mul(cos(angle)).add(normalGeometry.y.mul(sin(angle)));
    const up = normalGeometry.y.mul(cos(angle)).sub(u.mul(sin(angle)));
    const flatly = dir.mul(out).add(across.mul(w));
    return vec3(flatly.x, up, flatly.y);
  })();
  const bentPosition = Fn(() => {
    const u = dot(rest.xz, dir);
    const w = dot(rest.xz, across);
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
  const cloud = sprayed(0.26);
  const spread = cloud.g.mul(0.6).add(cloud.r.mul(0.4));
  const cooked = smoothstep(spread.sub(0.3), spread.add(0.3), tone.x.mul(1.6).sub(0.3));
  const spoilt = tone.y.mul(0.4).add(0.29);
  const burnt = smoothstep(spread.sub(0.1), spread.add(0.12), spoilt)
    .mul(smoothstep(0, 0.1, tone.y))
    .mul(float(1).sub(coat.dyed.mul(0.6)));
  const meat = mix(mix(coat.raw, coat.done, cooked), band, coat.dyed);
  const gloss = mix(float(0.62), float(1.15), cooked).mul(float(1).sub(burnt.mul(0.75)));
  const light = lit({
    tint: f3(mix(meat, vec3(0.056, 0.043, 0.032), burnt.mul(0.76))),
    normal,
    shine: f1(coat.shine.mul(mix(gloss, float(1), coat.dyed))),
    blur: f1(mix(3, 0.3, coat.shine.mul(3).clamp(0, 1))),
  });
  const material = seen(f3(mix(light, vec3(1, 0.98, 0.9), tone.z.mul(0.8))));
  material.positionNode = bentPosition;
  return material;
}

let shared: MeshBasicNodeMaterial | undefined;

export function fleshed(shape: BufferGeometry, flesh: Flesh): Mesh {
  shared ??= made();
  const mesh = new Mesh(shape, shared);
  mesh.userData.flesh = flesh;
  mesh.frustumCulled = false;
  return mesh;
}

import {
  Fn,
  clamp,
  dot,
  float,
  mix,
  modelViewProjection,
  normalize,
  positionLocal,
  pow,
  screenCoordinate,
  smoothstep,
  texture,
  vec2,
  vec4,
} from "three/tsl";
import {
  BackSide,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshBasicNodeMaterial,
  RedFormat,
  RenderTarget,
  SphereGeometry,
  UnsignedByteType,
  type Node,
  type Texture,
  type WebGPURenderer,
} from "three/webgpu";
import { air, bake, f2, f3, f4 } from "#/render/index.ts";
import { GROUND, HALO, VEIL } from "./lobes.ts";
import { drift, rolled, swell } from "./noise.ts";

const HORIZON = 0.42;
const WIDTH = 2 / HORIZON;
const FINE = { x: 512, z: 1024 };
const WISP = drift(21, 4, 1641, 0.55);
const STRETCH = 2.1;
const wisps = new WeakMap<WebGPURenderer, Texture>();

function clouds(renderer: WebGPURenderer): Texture {
  const old = wisps.get(renderer);
  if (old) return old;
  const target = new RenderTarget(FINE.x, FINE.z, {
    format: RedFormat,
    type: UnsignedByteType,
    depthBuffer: false,
  });
  bake(
    renderer,
    target,
    Fn(() => {
      const at = f2(screenCoordinate.xy.div(vec2(FINE.x * STRETCH, FINE.z))).toVar();
      return vec4(smoothstep(0.029, 0.415, swell(at, WISP, rolled)), 0, 0, 1);
    })() as unknown as Node<"vec4">,
  );
  wisps.set(renderer, target.texture);
  return target.texture;
}

export function skyDome(renderer: WebGPURenderer, radius: number): Mesh {
  const m = new MeshBasicNodeMaterial({ side: BackSide, depthWrite: false, fog: false });
  const d = f3(normalize(positionLocal));
  const h = d.y;
  let c = air.over(d);
  const wisp = texture(clouds(renderer), d.xz.div(h.max(0).add(HORIZON).mul(WIDTH)).add(0.5)).r;
  c = f3(mix(c, f3(air.cloud), wisp.mul(smoothstep(VEIL.from, VEIL.to, h)).mul(air.wisps)));
  c = f3(mix(c, f3(air.earth), smoothstep(0, -GROUND, h)));
  const a = clamp(dot(d, f3(air.sun)), 0, 1);
  const [wide, near] = HALO;
  const halo = pow(a, float(wide.tight))
    .mul(wide.bright)
    .add(pow(a, float(near.tight)).mul(near.bright));
  const disc = smoothstep(0.9994, 0.9997, a).mul(3.6);
  m.colorNode = c.add(f3(air.light).mul(halo.add(disc)));
  m.vertexNode = f4(modelViewProjection).xyww;
  const mesh = new Mesh(new SphereGeometry(radius, 48, 24), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  return mesh;
}

export function sunLight(size: number, map: number, away: number): DirectionalLight {
  const l = new DirectionalLight();
  l.castShadow = true;
  l.shadow.camera.layers.enable(1);
  l.shadow.mapSize.set(map, map);
  const c = l.shadow.camera;
  c.left = -size;
  c.right = size;
  c.top = size;
  c.bottom = -size;
  c.near = 1;
  c.far = away * 2;
  l.shadow.bias = -0.0004;
  l.shadow.normalBias = 0.12;
  l.shadow.radius = 2.4;
  return l;
}

export const fill = (): HemisphereLight => new HemisphereLight();

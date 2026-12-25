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
  uniform,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import {
  BackSide,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshBasicNodeMaterial,
  PMREMGenerator,
  RedFormat,
  RenderTarget,
  Scene,
  SphereGeometry,
  UnsignedByteType,
  Vector3,
  type CubeRenderTarget,
  type Node,
  type Texture,
  type WebGPURenderer,
} from "three/webgpu";
import { bake, drawAhead, f2, f4, type SkyLook } from "#/render/index.ts";
import { drift, rolled, swell } from "./noise.ts";
import { release } from "./release.ts";

const rgb = (hex: number): Node<"vec3"> => {
  const c = new Color(hex);
  return vec3(c.r, c.g, c.b) as unknown as Node<"vec3">;
};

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

export function skyDome(
  renderer: WebGPURenderer,
  look: SkyLook,
  radius: number,
  sunDisc: boolean,
): Mesh {
  const m = new MeshBasicNodeMaterial({ side: BackSide, depthWrite: false, fog: false });
  const d = normalize(positionLocal);
  const s = uniform(new Vector3(...look.sunDir).normalize());
  const h = d.y;
  let c = mix(rgb(look.haze), rgb(look.mid), smoothstep(0.0, 0.22, h));
  c = mix(c, rgb(look.zenith), smoothstep(0.16, 0.85, h));
  const wisp = texture(clouds(renderer), d.xz.div(h.max(0).add(HORIZON).mul(WIDTH)).add(0.5)).r;
  c = mix(c, vec3(1, 0.96, 0.88), wisp.mul(smoothstep(0.03, 0.3, h)).mul(look.cloud));
  c = mix(c, rgb(look.ground), smoothstep(0.0, -0.12, h));
  const a = clamp(dot(d, s), 0, 1);
  c = c.add(
    vec3(1, 0.82, 0.55).mul(
      pow(a, float(7))
        .mul(0.28)
        .add(pow(a, float(90)).mul(0.6)),
    ),
  );
  c = c.add(
    vec3(1, 0.93, 0.8)
      .mul(smoothstep(sunDisc ? 0.9994 : 0.996, sunDisc ? 0.9997 : 0.999, a))
      .mul(sunDisc ? 6 : 24),
  );
  m.colorNode = c;
  m.vertexNode = f4(modelViewProjection).xyww;
  const mesh = new Mesh(new SphereGeometry(radius, 48, 24), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  return mesh;
}

export function environment(
  renderer: WebGPURenderer,
  look: SkyLook,
): { texture: Texture; dispose(): void } {
  const s = new Scene();
  s.add(skyDome(renderer, look, 50, false));
  const g = new PMREMGenerator(renderer);
  const target = drawAhead<CubeRenderTarget>(
    renderer,
    (renderTarget) => g.fromScene(s, 0.02, 0.1, 100, { renderTarget }),
    () => release(s),
  );
  return {
    texture: target.texture,
    dispose: () => {
      target.dispose();
      g.dispose();
    },
  };
}

export function sunLight(look: SkyLook, size: number, map: number): DirectionalLight {
  const l = new DirectionalLight(look.sun, look.sunPower);
  l.castShadow = true;
  l.shadow.camera.layers.enable(1);
  l.shadow.mapSize.set(map, map);
  const c = l.shadow.camera;
  c.left = -size;
  c.right = size;
  c.top = size;
  c.bottom = -size;
  c.near = 1;
  c.far = size * 6;
  l.shadow.bias = -0.0004;
  l.shadow.normalBias = 0.12;
  l.shadow.radius = 2.4;
  return l;
}

export const fill = (look: SkyLook): HemisphereLight =>
  new HemisphereLight(look.mid, look.ground, look.ambient);

export const STUDIO: SkyLook = {
  zenith: 0x8fa7a4,
  mid: 0xcfc8ae,
  haze: 0xe8dcbb,
  ground: 0x8d7a5e,
  sun: 0xfff0d2,
  sunPower: 4.2,
  sunDir: [-0.55, 0.62, 0.6],
  ambient: 0.25,
  half: 650,
  cloud: 0.3,
};

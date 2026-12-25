import { bloom } from "three/examples/jsm/tsl/display/BloomNode.js";
import { fxaa } from "three/examples/jsm/tsl/display/FXAANode.js";
import { ao } from "three/examples/jsm/tsl/display/GTAONode.js";
import {
  clamp,
  dot,
  float,
  luminance,
  max,
  min,
  mix,
  mrt,
  normalView,
  output,
  packNormalToRGB,
  pass,
  renderOutput,
  sample,
  screenUV,
  smoothstep,
  texture,
  uniform,
  unpackRGBToNormal,
  uv,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import {
  BlendMode,
  MaterialBlending,
  NearestFilter,
  NoColorSpace,
  RenderPipeline,
  RenderTarget,
  UnsignedByteType,
  Vector2,
  type Camera,
  type Node,
  type Scene,
  type TextureNode,
  type WebGPURenderer,
} from "three/webgpu";
import { Bloom } from "./bloom.ts";
import { f1, f3, type F2, type F3 } from "./node.ts";
import { crisp, luma, smooth } from "./smooth.ts";
import { standing } from "./stand.ts";

const GLARE = 6;
const BRIGHT = 1.9;
const RESTORE = 5 / 3;

export type Quality = "low" | "mid" | "high";

interface Sheet {
  seen: TextureNode;
  draw(): void;
}
interface Show {
  rough: Sheet;
  even: Sheet;
  near: RenderPipeline;
  far: RenderPipeline;
}

export interface ViewPipeline {
  render(): void;
  warm(): void;
  scale: number;
  hurt: { value: number };
  dispose(): void;
}

export function createPipeline(
  renderer: WebGPURenderer,
  scene: Scene,
  camera: Camera,
  quality: Quality,
): ViewPipeline {
  const hurt = uniform(0);
  const scenePass = pass(scene, camera, { samples: 0 });
  const held: { dispose(): void }[] = [scenePass];
  const useAo = quality !== "low";
  const plain = { output, mark: vec4(0) };
  const targets = mrt(
    useAo ? { ...plain, normal: vec4(packNormalToRGB(normalView), 1) } : plain,
  ) as unknown as Node & { setBlendMode(n: string, b: unknown): void };
  const small = (name: string): TextureNode => {
    targets.setBlendMode(name, new BlendMode(MaterialBlending));
    const t = scenePass.getTexture(name);
    t.type = UnsignedByteType;
    t.minFilter = t.magFilter = NearestFilter;
    return scenePass.getTextureNode(name);
  };
  scenePass.setMRT(targets as never);
  const marks = small("mark");
  const color = scenePass.getTextureNode("output");
  const depth = scenePass.getTextureNode("depth");
  let lit: Node<"vec3"> = color.rgb as unknown as Node<"vec3">;
  if (useAo) {
    const facing = small("normal");
    const gtao = ao(
      depth,
      sample((at: Node<"vec2">) =>
        unpackRGBToNormal(facing.sample(at).rgb),
      ) as unknown as Node<"vec3">,
      camera,
    );
    gtao.resolutionScale = quality === "high" ? 0.75 : 0.5;
    gtao.radius.value = 3.2;
    gtao.thickness.value = 2;
    gtao.distanceExponent.value = 1.4;
    gtao.scale.value = 1.25;
    if (gtao.samples) gtao.samples.value = quality === "high" ? 12 : 8;
    held.push(gtao);
    const shade = mix(float(1), gtao.getTextureNode().r, facing.a);
    lit = lit.mul(mix(vec3(0.36, 0.35, 0.37), vec3(1, 1, 1), shade)) as unknown as Node<"vec3">;
  }
  const stands = standing(marks, depth, camera);
  lit = stands.over(f3(lit));
  const modern = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend === true;
  const blaze = (at: F2): F3 => {
    const read = (name: string): Node<"vec4"> =>
      texture(scenePass.getTexture(name)).sample(at) as unknown as Node<"vec4">;
    const glare = f3(min(read("output").rgb, GLARE).toVar());
    const peak = f1(max(glare.r, max(glare.g, glare.b)).toVar());
    return f3(glare.mul(min(1, float(GLARE).div(max(peak, 0.01)))));
  };
  const glow = modern
    ? new Bloom(blaze, 0.42, 0.55, BRIGHT)
    : bloom(vec4(blaze(uv() as unknown as F2), 1) as unknown as Node<"vec4">, 0.42, 0.55, BRIGHT);
  let c: Node<"vec3"> = lit.add(vec3(glow.rgb)) as unknown as Node<"vec3">;
  const toned = renderOutput(vec4(c, 1), renderer.toneMapping, renderer.outputColorSpace);
  c = toned.rgb as unknown as Node<"vec3">;
  const l = luminance(c);
  c = mix(vec3(l), c, float(1.07)) as unknown as Node<"vec3">;
  c = mix(c, c.mul(c).mul(vec3(3).sub(c.mul(2))), 0.26) as unknown as Node<"vec3">;
  c = c.mul(
    mix(vec3(0.985, 0.99, 1.025), vec3(1.01, 1.0, 0.985), smoothstep(0.08, 0.7, l)),
  ) as unknown as Node<"vec3">;
  const d = screenUV.sub(vec2(0.5, 0.5));
  const v = smoothstep(0.32, 0.86, dot(d, d).mul(2).sqrt());
  const edge = smoothstep(0.62, 1.05, dot(d, d).mul(2).sqrt()).mul(clamp(hurt, 0, 1));
  const framed = (f: F3): F3 =>
    f3(mix(f.mul(float(1).sub(v.mul(0.2))), vec3(0.5, 0.03, 0.01), edge.mul(0.7)));
  const lost = uniform(0);
  const size = new Vector2();
  const paint = (of: Node<"vec4">): RenderPipeline => {
    const p = new RenderPipeline(renderer, of);
    p.outputColorTransform = false;
    held.push(p);
    return p;
  };
  const blank = (): RenderTarget => {
    const t = new RenderTarget(1, 1, { depthBuffer: false, colorSpace: NoColorSpace });
    held.push(t);
    return t;
  };
  const onto = (target: RenderTarget, p: RenderPipeline): void => {
    const to = renderer.getRenderTarget();
    target.setSize(size.x, size.y);
    renderer.setRenderTarget(target);
    p.render();
    renderer.setRenderTarget(to);
  };
  const sheet = (of: F3): Sheet => {
    const shut = f3(clamp(of, 0, 1).toVar());
    const [target, p] = [blank(), paint(vec4(shut, luma(shut)))];
    return { seen: texture(target.texture) as unknown as TextureNode, draw: () => onto(target, p) };
  };
  const show = (of: F3, finish: (f: F3) => F3): Show => {
    const rough = sheet(of);
    const calm = (): F3 =>
      modern ? smooth(rough.seen) : f3((fxaa(rough.seen) as unknown as Node<"vec4">).rgb);
    const even = sheet(calm());
    return {
      rough,
      even,
      near: paint(vec4(finish(calm()), 1)),
      far: paint(vec4(finish(crisp(even.seen, f1(lost))), 1)),
    };
  };
  const main = show(f3(c), framed);
  held.push(glow);
  const lay = ({ rough, even, near, far }: Show): RenderPipeline => {
    renderer.getDrawingBufferSize(size);
    stands.size(size.x, size.y);
    rough.draw();
    if (!lost.value) return near;
    even.draw();
    return far;
  };
  return {
    get scale() {
      return 1 - lost.value / RESTORE;
    },
    set scale(to: number) {
      lost.value = (1 - to) * RESTORE;
    },
    render: () => lay(main).render(),
    warm() {
      lay(main);
      main.even.draw();
      main.far.render();
      main.near.render();
    },
    hurt: hurt as unknown as { value: number },
    dispose: () => held.forEach((h) => h.dispose()),
  };
}

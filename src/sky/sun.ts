import {
  Fn,
  If,
  add,
  cos,
  float,
  interleavedGradientNoise,
  lightShadowMatrix,
  min,
  normalWorldGeometry,
  positionWorld,
  renderGroup,
  screenCoordinate,
  sin,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import {
  DepthTexture,
  DirectionalLight,
  LessEqualCompare,
  Matrix4,
  Object3D,
  RenderTarget,
  ShadowNode,
  UnsignedShortType,
  Vector3,
  type DirectionalLightShadow,
  type Node,
  type NodeBuilder,
} from "three/webgpu";
import { f1, f3, type F1, type F2, type F3, type SkyLook } from "#/render/index.ts";

export const MOVES = 1;
export const STANDS = 2;

const UP = new Vector3(0, 1, 0);
const LONG = 760;
const TAPS = 5;
const RING = Array.from({ length: TAPS }, (_, k) => {
  const [turn, out] = [k * Math.PI * (3 - Math.sqrt(5)), Math.sqrt((k + 0.5) / TAPS)];
  return [Math.cos(turn) * out, Math.sin(turn) * out] as const;
});
const spin = interleavedGradientNoise(screenCoordinate.xy).mul(Math.PI * 2);
const turned = vec2(cos(spin), sin(spin)).toVar();

class Caster extends Object3D {
  readonly shadow: DirectionalLightShadow;
  readonly lift: number;
  readonly swell: number;
  private readonly soft: number;
  readonly target = new Object3D();
  readonly blur = uniform(0).setGroup(renderGroup);
  override castShadow = true;

  constructor(
    shadow: DirectionalLightShadow,
    layer: number,
    lift: number,
    swell: number,
    soft: number,
  ) {
    super();
    this.shadow = shadow;
    this.lift = lift;
    this.swell = swell;
    this.soft = soft;
    shadow.camera.layers.set(layer);
    shadow.camera.near = 1;
    shadow.camera.far = LONG * 2;
    this.add(this.target);
  }

  span(r: number): void {
    const c = this.shadow.camera;
    c.left = c.bottom = -r;
    c.right = c.top = r;
    c.updateProjectionMatrix();
  }

  size(size: number): void {
    this.shadow.mapSize.set(size, size);
    this.blur.value = this.soft / size;
  }
}

interface Film {
  shadowMap: RenderTarget;
  depthTexture: DepthTexture;
}

class Cast extends ShadowNode {
  private readonly from: Caster;
  constructor(from: Caster) {
    super(from as unknown as DirectionalLight, from.shadow);
    this.from = from;
  }

  setupRenderTarget({ mapSize: { width, height } }: DirectionalLightShadow): Film {
    const depthTexture = new DepthTexture(width, height, UnsignedShortType);
    depthTexture.compareFunction = LessEqualCompare;
    return { shadowMap: new RenderTarget(width, height, { count: 0, depthTexture }), depthTexture };
  }

  setupShadowCoord(): F3 {
    const { from } = this;
    const p = f3(
      lightShadowMatrix(from as unknown as DirectionalLight).mul(
        vec4(positionWorld.add(normalWorldGeometry.mul(from.swell)), 1),
      ).xyz,
    );
    return f3(vec3(p.x, p.y.oneMinus(), p.z.sub(from.lift)));
  }

  setupShadowFilter(
    _: NodeBuilder,
    { depthTexture, shadowCoord: at }: { depthTexture: DepthTexture; shadowCoord: F3 },
  ): F1 {
    const read = (x: number, y: number): F1 => {
      const off = vec2(turned.x.mul(x).sub(turned.y.mul(y)), turned.y.mul(x).add(turned.x.mul(y)));
      return f1(
        texture(depthTexture, at.xy.add(off.mul(this.from.blur)) as unknown as F2).compare(at.z),
      );
    };
    return f1(
      Fn(() => {
        const open = float(1).toVar();
        const inside = at.x
          .greaterThanEqual(0)
          .and(at.x.lessThanEqual(1))
          .and(at.y.greaterThanEqual(0))
          .and(at.y.lessThanEqual(1))
          .and(at.z.lessThanEqual(1));
        If(inside, () => {
          const [first, second, ...rest] = RING.map(([x, y]) => read(x, y));
          open.assign(add(first!, second!, ...rest).div(TAPS));
        });
        return open;
      })(),
    );
  }
}

export class Sun {
  readonly light: DirectionalLight;
  readonly open: F1;
  private readonly still: Caster;
  private readonly live: Caster;
  private readonly from: Vector3;
  private readonly frame = new Matrix4();
  private readonly back = new Matrix4();
  private readonly p = new Vector3();
  private reach = 0;

  constructor(look: SkyLook, half: number, size: number) {
    this.light = new DirectionalLight(look.sun, look.sunPower);
    this.from = new Vector3(...look.sunDir).normalize();
    this.light.position.copy(this.from).multiplyScalar(LONG);
    this.light.castShadow = true;
    this.still = new Caster(this.light.shadow.clone(), STANDS, 0.0006, 0.24, 1.9);
    this.live = new Caster(this.light.shadow.clone(), MOVES, 0.00012, 0.08, 2.1);
    this.frame.lookAt(this.from, new Vector3(), UP);
    this.back.copy(this.frame).invert();
    this.still.position.copy(this.light.position);
    this.still.target.position.copy(this.from).multiplyScalar(-LONG);
    this.still.span(half);
    this.still.shadow.autoUpdate = false;
    this.light.add(this.light.target);
    this.light.target.position.copy(this.from).multiplyScalar(-LONG);
    this.size(size);
    this.aim(0, 0, 0, half);
    const [still, live] = [this.still, this.live].map((c) => new Cast(c) as unknown as F1);
    this.open = f1(
      Fn(() => {
        turned.toStack();
        return min(still!, live!);
      })(),
    );
    (this.light.shadow as unknown as { shadowNode: Node }).shadowNode = this.open;
  }

  get parts(): Object3D[] {
    return [this.light, this.still, this.live];
  }

  renew(): void {
    this.still.shadow.needsUpdate = true;
  }

  size(size: number): void {
    this.still.size(size);
    this.renew();
    this.live.size(size);
    this.reach = 0;
  }

  aim(x: number, y: number, z: number, r: number): void {
    if (r !== this.reach) this.live.span((this.reach = r));
    const texel = (r * 2) / this.live.shadow.mapSize.width;
    this.p.set(x, y, z).applyMatrix4(this.back);
    this.p.x = Math.round(this.p.x / texel) * texel;
    this.p.y = Math.round(this.p.y / texel) * texel;
    this.p.z = 0;
    this.p.applyMatrix4(this.frame);
    this.live.position.copy(this.p).addScaledVector(this.from, LONG);
    this.live.target.position.copy(this.from).multiplyScalar(-LONG);
  }

  dispose(): void {
    this.still.shadow.dispose();
    this.live.shadow.dispose();
  }
}

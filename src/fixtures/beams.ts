import {
  abs,
  cameraPosition,
  cross,
  dot,
  float,
  normalize,
  positionGeometry,
  smoothstep,
  texture,
  time,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import type { Vector3 } from "three/webgpu";
import { Batch, f1, f2, f3, f4, grainTexture, power } from "#/render/index.ts";
import type { F4 } from "#/render/index.ts";
import { WARM } from "./floods.ts";

const ORDER = 4;
const SIDES = 14;
const MOUTH = 1.2;
const SPREAD = 0.2;
const GLOW = 0.16;

const RIM = Array.from({ length: SIDES + 1 }, (_, n) => (n / SIDES) * Math.PI * 2);
const TUBE = {
  position: RIM.flatMap((turn) => [0, 1].flatMap((far) => [Math.cos(turn), far, Math.sin(turn)])),
  index: RIM.slice(1).flatMap((_, n) => {
    const [a, b, c, d] = [n * 2, n * 2 + 1, n * 2 + 3, n * 2 + 2];
    return [a, b, c, a, c, d];
  }),
} as const;

export class Beams {
  readonly batch: Batch;

  constructor(most: number) {
    const batch = new Batch(most, 2, TUBE.position, TUBE.index, ORDER);
    const [from, way] = [batch.row(0), batch.row(1)];
    const { x: c, y: far, z: s } = positionGeometry;
    const side = f3(normalize(cross(f3(way.xyz), vec3(0.01, 0.02, 1))));
    const up = f3(cross(side, f3(way.xyz)));
    const out = f3(side.mul(c).add(up.mul(s)));
    const long = f1(far.mul(way.w));
    const at = f3(from.xyz.add(f3(way.xyz).mul(long)).add(out.mul(long.mul(SPREAD).add(MOUTH))));
    batch.material.positionNode = at;
    const eye = f3(normalize(cameraPosition.sub(at)));
    const edge = f1(varying(abs(dot(out, eye)), "vBeamEdge"));
    const spot = f3(varying(at, "vBeamAt"));
    const share = f1(varying(far, "vBeamFar"));
    const drift = f2(vec2(spot.x.add(spot.z), spot.y.sub(time.mul(3))).mul(0.021));
    const dust = f4(texture(grainTexture(), drift));
    const thin = power(float(1).sub(share), 1.5).mul(smoothstep(0, 0.05, share));
    const glow = power(edge, 1.8)
      .mul(thin)
      .mul(dust.x.mul(1.3).add(0.2))
      .mul(varying(from.w, "vBeamPower"))
      .mul(GLOW);
    batch.material.outputNode = vec4(vec3(...WARM).mul(glow), 0) as unknown as F4;
    this.batch = batch;
  }

  put({ x, y, z }: Vector3, way: Vector3, long: number, bright: number): void {
    if (bright < 0.01) return;
    this.batch.put([x, y, z, bright], [way.x, way.y, way.z, long]);
  }
}

import {
  cameraPosition,
  exp,
  float,
  min,
  mix,
  output,
  positionWorld,
  smoothstep,
  uniform,
  vec4,
} from "three/tsl";
import { Color, Vector3, type Node } from "three/webgpu";
import { f1, f3, type F1, type F3 } from "./node.ts";

export type V = [number, number, number];

export interface SkyLook {
  zenith: number;
  mid: number;
  haze: number;
  ground: number;
  sun: number;
  sunPower: number;
  sunDir: V;
  ambient: number;
  half: number;
  cloud: number;
  cloudTint: number;
}

export const lin = (hex: number): V => {
  const c = new Color(hex);
  return [c.r, c.g, c.b];
};

const blank = () => uniform(new Vector3());
export const RISES = { mid: [0, 0.22], high: [0.16, 0.85] } as const;
const HALF = Math.sqrt(Math.LN2);
const DEEPEST = 0.8;
const FACING = 0.7;

class Air {
  readonly sun = uniform(new Vector3(0, 1, 0));
  readonly light = blank();
  readonly sky = blank();
  readonly bounce = blank();
  readonly haze = blank();
  readonly low = blank();
  readonly mid = blank();
  readonly high = blank();
  readonly earth = blank();
  readonly cloud = blank();
  readonly wisps = uniform(0);
  readonly #thick = uniform(0);

  turn(look: SkyLook): void {
    const [low, mid, earth] = [lin(look.haze), lin(look.mid), lin(look.ground)];
    const each = (tone: (i: 0 | 1 | 2) => number): V => [tone(0), tone(1), tone(2)];
    const sun = lin(look.sun);
    this.sun.value.set(...look.sunDir).normalize();
    this.light.value.set(...each((i) => (sun[i] * look.sunPower) / Math.PI));
    this.sky.value.set(
      ...each((i) => (mid[i] * 0.6 + low[i] * 0.4) * 0.5 + (mid[i] * look.ambient) / Math.PI),
    );
    this.bounce.value.set(...each((i) => earth[i] * 0.22));
    this.haze.value.set(...each((i) => low[i] + (mid[i] - low[i]) * 0.35));
    this.low.value.set(...low);
    this.mid.value.set(...mid);
    this.high.value.set(...lin(look.zenith));
    this.earth.value.set(...earth);
    this.cloud.value.set(...lin(look.cloudTint));
    this.wisps.value = look.cloud;
    this.#thick.value = HALF / look.half;
  }

  over(way: F3): F3 {
    const low = mix(f3(this.low), f3(this.mid), smoothstep(...RISES.mid, way.y));
    return f3(mix(low, f3(this.high), smoothstep(...RISES.high, way.y)));
  }

  fade(at: F3): F1 {
    const d = f1(cameraPosition.distance(at)).mul(this.#thick);
    return f1(min(float(1).sub(exp(d.mul(d).negate())), DEEPEST));
  }

  lit(c: V): V {
    const [sun, sky, under] = [this.light.value, this.sky.value, this.bounce.value];
    return [
      c[0] * (sky.x * 0.8 + under.x * 0.3 + sun.x * FACING),
      c[1] * (sky.y * 0.8 + under.y * 0.3 + sun.y * FACING),
      c[2] * (sky.z * 0.8 + under.z * 0.3 + sun.z * FACING),
    ];
  }

  fog(): Node<"vec4"> {
    return vec4(
      mix(output.xyz, f3(this.haze), this.fade(f3(positionWorld))),
      output.w,
    ) as unknown as Node<"vec4">;
  }
}

export const air = new Air();

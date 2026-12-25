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
  vec3,
  vec4,
} from "three/tsl";
import { Color, Vector3, type Node, type NodeBuilder, type NodeMaterial } from "three/webgpu";
import { either3, f1, f3, type F1, type F3, type F4 } from "./node.ts";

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

const vec = (v: V): Vector3 => new Vector3(...v);
const blank = () => uniform(new Vector3());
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
    const low = mix(f3(this.low), f3(this.mid), smoothstep(0, 0.22, way.y));
    return f3(mix(low, f3(this.high), smoothstep(0.16, 0.85, way.y)));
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

export const HAZY = 0.4;
export function pierce(m: NodeMaterial, share: number): void {
  const thick = m.setupFog.bind(m) as (b: NodeBuilder, out: Node) => Node;
  m.setupFog = ((b: NodeBuilder, out: Node) =>
    mix(out as F4, thick(b, out) as F4, share)) as unknown as typeof m.setupFog;
}

const OWN = lin(0x12c2ea);
const FOE = lin(0xff2347);

export class Sides {
  private readonly first = uniform(vec(OWN));
  private readonly second = uniform(vec(FOE));
  private own = 0;

  face(team: number): void {
    this.own = team;
    this.first.value.set(...(team === 0 ? OWN : FOE));
    this.second.value.set(...(team === 0 ? FOE : OWN));
  }

  rgb(team: number): V {
    return team === this.own ? OWN : FOE;
  }

  tone(team: number, k = 1, white = 0): V {
    return [-1 - team, k, white];
  }

  read(c: F3): F3 {
    const team = either3(c.x.greaterThan(-1.5), this.first, this.second);
    return either3(c.x.lessThan(0), mix(team, vec3(1, 0.94, 0.82), c.z).mul(c.y), c);
  }
}

export function flame(t: F1): F3 {
  const p = t.mul(t).mul(t).mul(9);
  const glow = smoothstep(0.2, 0.52, t);
  return f3(
    vec3(
      p.add(glow.mul(0.82)),
      p
        .mul(0.6)
        .mul(smoothstep(0.15, 0.75, t))
        .add(glow.mul(0.2)),
      p
        .mul(0.3)
        .mul(smoothstep(0.45, 1, t))
        .add(glow.mul(0.012)),
    ),
  );
}

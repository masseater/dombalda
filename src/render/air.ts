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
import { clamp } from "#/math.ts";
import { either3, f1, f3, type F1, type F3, type F4 } from "./node.ts";

export interface SkyLook {
  zenith: number;
  mid: number;
  haze: number;
  ground: number;
  sun: number;
  sunPower: number;
  sunDir: [number, number, number];
  ambient: number;
  half: number;
  cloud: number;
}

export type V = [number, number, number];

export const lin = (hex: number): V => {
  const c = new Color(hex);
  return [c.r, c.g, c.b];
};

const vec = (v: V): Vector3 => new Vector3(...v);
const HALF = Math.sqrt(Math.LN2);
const DEEPEST = 0.8;
const gain = (v: V, k: number): V => [v[0] * k, v[1] * k, v[2] * k];

export class Air {
  readonly dir: V;
  readonly sun;
  readonly light;
  readonly sky;
  readonly bounce;
  readonly haze;
  readonly thick: number;

  constructor(look: SkyLook) {
    const d = new Vector3(...look.sunDir).normalize();
    const [mid, haze, ground] = [lin(look.mid), lin(look.haze), lin(look.ground)];
    this.dir = [d.x, d.y, d.z];
    this.sun = uniform(d);
    this.light = uniform(vec(gain(lin(look.sun), look.sunPower / Math.PI)));
    this.sky = uniform(
      vec(
        [0, 1, 2].map(
          (i) => (mid[i]! * 0.6 + haze[i]! * 0.4) * 0.5 + (mid[i]! * look.ambient) / Math.PI,
        ) as V,
      ),
    );
    this.bounce = uniform(vec(gain(ground, 0.22)));
    this.haze = uniform(vec([0, 1, 2].map((i) => haze[i]! + (mid[i]! - haze[i]!) * 0.35) as V));
    this.thick = HALF / look.half;
  }

  fade(at: F3): F1 {
    const d = f1(cameraPosition.distance(at)).mul(this.thick);
    return f1(min(float(1).sub(exp(d.mul(d).negate())), DEEPEST));
  }

  tones(c: V): { dim: V; sun: V } {
    const [sun, sky, under] = [this.light.value, this.sky.value, this.bounce.value];
    return {
      dim: [
        c[0] * (sky.x * 0.8 + under.x * 0.3),
        c[1] * (sky.y * 0.8 + under.y * 0.3),
        c[2] * (sky.z * 0.8 + under.z * 0.3),
      ],
      sun: [c[0] * sun.x, c[1] * sun.y, c[2] * sun.z],
    };
  }

  facing(face: number, lit: number): number {
    return lit * (0.34 + 0.66 * clamp(0.5 + 0.62 * face, 0, 1));
  }

  fog(): Node<"vec4"> {
    return vec4(
      mix(output.xyz, f3(this.haze), this.fade(f3(positionWorld))),
      output.w,
    ) as unknown as Node<"vec4">;
  }
}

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

import {
  abs,
  attribute,
  clamp,
  dFdx,
  dFdy,
  dot,
  float,
  floor,
  length,
  max,
  mix,
  normalGeometry,
  normalView,
  normalWorld,
  positionGeometry,
  positionViewDirection,
  positionWorld,
  smoothstep,
  step,
  texture,
  uniform,
  vec2,
  vec3,
} from "three/tsl";
import { Color, MeshStandardNodeMaterial, Vector3 } from "three/webgpu";
import type { Node, Texture } from "three/webgpu";
import { f1, f2, f3, f4, grainTexture, lamps } from "#/render/index.ts";
import type { F1, F2, F3, F4, Team } from "#/render/index.ts";

export interface Dyes {
  first?: F3;
  second?: F3;
  third?: F3;
  lamp?: F3;
  bright?: F1;
  damage?: F1;
  shift?: F2;
  backlit?: boolean;
  lit?: boolean;
  power?: F1;
  flood?: F3;
}

export interface Livery {
  first: number;
  second: number;
  third?: number;
  lamp: number;
}

export interface TeamLivery extends Livery {
  team: Team;
}

export interface Coat {
  material: MeshStandardNodeMaterial;
  first: { value: Color };
  second: { value: Color };
  lamp: { value: Color };
  bright: { value: number };
  damage: { value: number };
  flash: { value: number };
  dust: { value: number };
  wound: { value: Vector3 };
}

export const DAYLIT = 0.22;
const near = (at: number, wide = 0.12) => [at - wide, at + wide] as const;

const WORKLIGHT = vec3(1, 0.83, 0.58);
const POOL = 4.5;
const ALL_OVER = 0.22;

function spilled(lamp: F3, bright: F1): F3 {
  const held = floor(
    f4(attribute("aShine", "vec4"))
      .w.mul(32767 / 128)
      .add(0.5),
  );
  const levels = vec2(floor(held.div(16)), held.mod(16)).div(15);
  const shine = f2(levels.toVarying());
  const [plain, own] = [shine.x.mul(shine.x), shine.y.mul(shine.y)];
  return f3(WORKLIGHT.mul(plain).add(lamp.mul(own).mul(bright)).mul(lamps).mul(POOL));
}

export function coat(decals: Texture, wear: number, livery: Livery, dyes: Dyes = {}): Coat {
  const m = new MeshStandardNodeMaterial();
  const first = dyes.first ?? uniform(new Color(livery.first));
  const second = dyes.second ?? uniform(new Color(livery.second));
  const third = dyes.third ?? dyes.first ?? uniform(new Color(livery.third ?? livery.first));
  const lamp = dyes.lamp ?? uniform(new Color(livery.lamp));
  const bright = f1(dyes.bright ?? uniform(1));
  const damage = f1(dyes.damage ?? uniform(0));
  const flash = uniform(0);
  const dust = uniform(0.6);
  const wound = uniform(new Vector3());
  const paint = f4(attribute("aColor", "vec4"));
  const surf = f4(attribute("aSurf", "vec4"));
  const look = f4(attribute("aLook", "vec4"));
  const team = paint.w.mul(4);
  const is = (n: number): F1 => {
    const [from, to] = near(n, 0.4);
    return f1(step(from, team).mul(step(team, to)));
  };
  const [rough, metal, glow, tone] = [surf.x, surf.y, surf.z.mul(4), surf.w];
  const [ao, ridge] = [look.x, look.y];
  const luma = vec3(0.3, 0.55, 0.15);
  const livened = (by: F3): F3 => f3(by.mul(dot(paint.xyz, luma)));
  let base = f3(paint.xyz);
  base = f3(mix(base, livened(f3(first)), is(1)));
  base = f3(mix(base, livened(f3(second)), is(2)));
  base = f3(mix(base, livened(f3(lamp)), is(3)));
  base = f3(mix(base, livened(f3(third)), is(4)));

  const p = positionGeometry;
  const n = abs(normalGeometry);
  const alongX = step(max(n.y, n.z), n.x);
  const alongY = step(n.z, n.y).mul(float(1).sub(alongX));
  const lay = (v: F3): F2 => f2(mix(mix(v.xy, v.xz, alongY), v.zy, alongX));
  const at = dyes.shift ? f2(lay(f3(p)).add(dyes.shift)) : lay(f3(p));
  const [gx, gy] = [lay(f3(dFdx(p))), lay(f3(dFdy(p)))];
  const grain = (k: F2, shift: number): F4 => {
    const seen = texture(grainTexture(), at.mul(k).add(shift)) as unknown as {
      grad(a: unknown, b: unknown): unknown;
    };
    return f4(seen.grad(gx.mul(k), gy.mul(k)) as Node);
  };
  const wide = grain(f2(vec2(0.021, 0.021)), 0.31);
  const close = grain(f2(vec2(0.11, 0.11)), 0);
  const run = grain(f2(vec2(0.13, 0.012)), 0.57);
  const cloud = wide.x;
  const flake = close.w.mul(0.6).add(wide.w.mul(0.4));
  const upright = float(1).sub(alongY);

  const painted = smoothstep(0.75, 0.35, metal).mul(smoothstep(0.05, 0.3, rough));
  const crease = smoothstep(0.62, 0.12, ao);
  const streak = smoothstep(0.5, 0.72, run.w).mul(upright);
  const worn = damage.mul(0.5).add(uniform(wear));
  const rust = smoothstep(
    0.7,
    0.78,
    flake
      .add(ridge.mul(0.15))
      .add(crease.mul(0.07))
      .add(streak.mul(0.08))
      .add(worn.mul(0.24).sub(0.13)),
  ).mul(painted);
  const rusted = mix(
    vec3(0.05, 0.022, 0.012),
    vec3(0.24, 0.085, 0.03),
    close.y.mul(0.7).add(cloud.mul(0.4)),
  );
  const scratch = close.z.mul(smoothstep(0.42, 0.72, wide.w.add(worn.mul(0.2)))).mul(painted);
  const grime = streak
    .mul(0.42)
    .add(crease.mul(0.22))
    .add(smoothstep(0.62, 0.3, cloud).mul(0.22))
    .mul(clamp(worn.mul(1.4), 0, 1));

  let c = f3(
    base.mul(mix(float(0.86), float(1.14), tone)).mul(mix(float(0.92), float(1.08), cloud)),
  );
  const stuck = f4(texture(decals, look.zw));
  const labelled = step(0.0004, look.z);
  const kept = labelled.mul(float(1).sub(rust.mul(0.85)));
  c = f3(c.mul(float(1).sub(stuck.w.mul(kept))).add(stuck.xyz.mul(kept)));
  c = f3(mix(c, c.mul(1.14).add(0.02), ridge.mul(painted).mul(0.6)));
  c = f3(mix(c, c.mul(vec3(0.42, 0.37, 0.33)), grime));
  c = f3(mix(c, rusted, rust));
  c = f3(mix(c, vec3(0.34, 0.33, 0.32), scratch.mul(0.55)));
  c = f3(c.mul(mix(vec3(1, 1, 1), vec3(0.66, 0.62, 0.6), crease)));
  const settled = smoothstep(0.55, 0.95, normalWorld.y)
    .mul(smoothstep(0.35, 0.75, cloud))
    .mul(0.5)
    .add(
      smoothstep(9, 0, positionWorld.y)
        .mul(smoothstep(0.3, 0.8, flake))
        .mul(0.55),
    )
    .mul(dust);
  c = f3(mix(c, vec3(0.42, 0.37, 0.31), settled));
  const soot = smoothstep(0.62, 0.34, cloud).mul(damage).mul(0.6);
  c = f3(mix(c, vec3(0.025, 0.022, 0.02), soot));

  const own = mix(float(DAYLIT), float(1), lamps).mul(dyes.power ?? 1);
  const lit = clamp(glow, 0, 1).mul(mix(own, float(bright), is(3)));
  m.colorNode = mix(c, vec3(0.02, 0.02, 0.02), clamp(glow, 0, 0.85));
  m.aoNode = ao;
  m.roughnessNode = clamp(
    rough
      .add(cloud.sub(0.5).mul(0.16))
      .add(close.y.sub(0.5).mul(0.1))
      .add(rust.mul(0.35))
      .add(settled.mul(0.5))
      .add(grime.mul(0.15)),
    0.06,
    1,
  );
  m.metalnessNode = clamp(max(metal, scratch.mul(0.4)).sub(rust).sub(settled).sub(soot), 0, 1);
  const facing = clamp(dot(normalView, positionViewDirection), 0, 1);
  const struck = vec3(1, 0.84, 0.62)
    .mul(flash)
    .mul(smoothstep(0.1, 0.9, facing))
    .mul(mix(ALL_OVER, 1, smoothstep(13, 2, length(positionWorld.sub(wound)))));
  const shone = dyes.backlit ? mix(base, stuck.xyz, stuck.w.mul(labelled)) : base;
  const glowing = f3(shone.mul(lit).mul(glow).mul(2.4).add(struck));
  const given = [
    ...(dyes.lit ? [spilled(f3(lamp), bright)] : []),
    ...(dyes.flood ? [f3(dyes.flood.mul(ao).mul(ao))] : []),
  ];
  m.emissiveNode = given.reduce((all, light) => f3(all.add(c.mul(light))), glowing);
  return {
    material: m,
    first,
    second,
    lamp,
    bright,
    damage,
    flash,
    dust,
    wound,
  } as unknown as Coat;
}

export const LIVERY = {
  friend: {
    first: 0x2f6f96,
    second: 0xdfe6e8,
    third: 0x23827c,
    lamp: 0x35f0c0,
    team: "friend",
  },
  foe: { first: 0xa83a26, second: 0xe6ddd2, third: 0xc9542a, lamp: 0xff2a1a, team: "foe" },
} as const satisfies Record<string, TeamLivery>;

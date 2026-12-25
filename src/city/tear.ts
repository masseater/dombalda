import {
  Loop,
  dot,
  float,
  floor,
  int,
  interleavedGradientNoise,
  max,
  min,
  mix,
  screenCoordinate,
  select,
  smoothstep,
  uniform,
  vec2,
  vec3,
} from "three/tsl";
import { Vector3 } from "three/webgpu";
import type { PropertyNode } from "three/webgpu";
import { f1, f2, f3 } from "#/render/index.ts";
import type { F1, F2, F3 } from "#/render/index.ts";
import type { LotState } from "./state.ts";
import { dice1, flatGrain, num } from "./tsl.ts";
import type { B1, Num } from "./tsl.ts";

const FRAY = 0.5;
const REACH = 1 + FRAY / 2;
const GRAIN = 0.45;
const SHARD = 1.9;
const SHRINK = 1;
const MARGIN = 0.74;

export class Peep {
  readonly #eye = uniform(new Vector3());
  readonly #line = uniform(new Vector3(1, 0, 0));
  readonly #wide = uniform(0);
  readonly #from = new Vector3();
  readonly #way = new Vector3();
  #size = 0;

  aim(eye: Vector3, subject: Vector3, wide: number): void {
    this.#from.copy(eye);
    this.#way.copy(subject).sub(eye);
    this.#size = wide;
    this.#eye.value.copy(eye);
    this.#line.value.copy(this.#way);
    this.#wide.value = wide;
  }

  kept(at: F3, luck: Num = 0): F1 {
    const off = f3(at.sub(f3(this.#eye)));
    const line = f3(this.#line);
    const full = max(dot(line, line), 0.01);
    const along = f1(dot(off, line).div(full));
    const aside = f1(off.sub(line.mul(along)).length());
    const wave = flatGrain(f2(vec2(at.x.add(at.z), at.y).mul(0.04))).x.sub(0.5);
    const wide = f1(this.#wide).mul(wave.mul(FRAY).add(1));
    const beyond = along.sub(MARGIN).mul(full.sqrt()).add(wave.mul(5));
    return f1(max(aside.sub(wide), beyond).add(num(luck).mul(0.5)));
  }

  meets(x: number, z: number, high: number, reach: number): boolean {
    const steps = 9;
    const wide = this.#size * REACH + 1;
    for (let n = 0; n <= steps; n++) {
      const t = (n / steps) * (MARGIN + 0.05);
      const y = this.#from.y + this.#way.y * t;
      if (y - wide > high) continue;
      const dx = this.#from.x + this.#way.x * t - x;
      const dz = this.#from.z + this.#way.z * t - z;
      if (Math.hypot(dx, dz) < reach + wide) return true;
    }
    return false;
  }
}

const f2At = (at: F2, scale: number): F2 => f2(at.mul(scale));

const jitter = (cell: F2): F2 => {
  const [x, y] = [f1(cell.x.add(900)), f1(cell.y.add(900))];
  return f2(vec2(dice1(x, y, 3), dice1(x, y, 4)));
};

export interface Shard {
  heart: F2;
  own: F2;
  seam: F1;
  joint: F1;
}

export const shattered = (at: F2): Shard => {
  const bend = flatGrain(f2At(at, 0.09), 0);
  const p = f2(at.div(SHARD).add(bend.xw.mul(0.5)).toVar());
  const cell = f2(floor(p).toVar());
  const [near, next, third] = [9, 9, 9].map((n) => f1(float(n).toVar())) as [
    PropertyNode<"float">,
    PropertyNode<"float">,
    PropertyNode<"float">,
  ];
  const [own, heart] = [0.5, 0].map((n) => f2(vec2(n).toVar())) as [
    PropertyNode<"vec2">,
    PropertyNode<"vec2">,
  ];
  for (const i of [-1, 0, 1])
    for (const j of [-1, 0, 1]) {
      const each = f2(cell.add(vec2(i, j)));
      const dice = f2(jitter(each).toVar());
      const to = f2(each.add(dice).sub(p).toVar());
      const far = f1(to.length().toVar());
      const nearer = far.lessThan(near);
      own.assign(select(nearer, dice, own));
      heart.assign(select(nearer, to, heart));
      third.assign(min(third, max(next, far)));
      next.assign(min(next, max(near, far)));
      near.assign(min(near, far));
    }
  return {
    heart: f2(heart.mul(SHARD)),
    own,
    seam: f1(next.sub(near).mul(SHARD)),
    joint: f1(third.sub(near)),
  };
};

export const shed = (kept: F1, { seam }: Shard): B1 =>
  kept.lessThan(0).or(seam.lessThan(smoothstep(SHRINK, 0, kept).mul(SHARD * 0.8))) as unknown as B1;

export function bitten(state: LotState, lot: F1, home: F3, hold: Num, share: Num = 1): F1 {
  const count = int(state.head(lot).x);
  const off = f1(float(99).toVar());
  Loop({ start: int(0), end: count, type: "int", condition: "<" }, ({ i }) => {
    const hole = state.hole(lot, f1(float(i))).toVar();
    const size = hole.w.mul(share);
    const held = num(hold).mul(min(size.mul(0.3), 1.7));
    off.assign(min(off, home.sub(hole.xyz).length().sub(size).add(held)));
  });
  return off;
}

export const frayed = (kept: F1): B1 =>
  kept.lessThan(interleavedGradientNoise(screenCoordinate.xy).mul(GRAIN)) as unknown as B1;

export const rubbleTone = (at: F2): F3 => {
  const stones = flatGrain(f2At(at, 0.93), 1);
  const cloud = flatGrain(f2At(at, 0.12), 1);
  const paste = mix(vec3(0.255, 0.25, 0.238), vec3(0.345, 0.335, 0.312), cloud.x);
  const pebble = smoothstep(0.52, 0.66, stones.w);
  const tint = mix(vec3(0.21, 0.205, 0.2), vec3(0.45, 0.43, 0.4), stones.x);
  return f3(mix(paste, tint, pebble.mul(0.8)).mul(stones.y.mul(0.3).add(0.85)));
};

export interface Split {
  line: F1;
  bare: F1;
}

export const cracked = (at: F2, { seam, joint }: Shard, strain: F1): Split => {
  const patch = flatGrain(f2At(at, 0.021), 0);
  const reach = smoothstep(0.5, 0.95, patch.x.add(strain.mul(0.3)));
  const swell = flatGrain(f2At(at, 0.15), 0).w.mul(1.5).add(0.15);
  const wide = f1(strain.mul(reach).mul(swell).mul(0.075).toVar());
  const line = smoothstep(wide, wide.mul(0.2), seam).mul(smoothstep(0.005, 0.02, wide));
  const scab = strain.mul(reach).mul(patch.w).mul(0.4).sub(patch.y.mul(0.1));
  return { line: f1(line), bare: f1(smoothstep(0.02, 0.035, scab.sub(joint))) };
};

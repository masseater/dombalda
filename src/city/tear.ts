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
  step,
  uniform,
  vec2,
  vec3,
} from "three/tsl";
import { Vector3 } from "three/webgpu";
import type { PropertyNode } from "three/webgpu";
import { f1, f2, f3, f4 } from "#/render/index.ts";
import type { F1, F2, F3, F4 } from "#/render/index.ts";
import type { LotState } from "./state.ts";
import { dice1, flatGrain, num } from "./tsl.ts";
import type { B1, Num } from "./tsl.ts";
import type { Body } from "./veils.ts";

const SHARD = 1.9;
const FOOT = 1;
const FAR = 9;

export const faded = (high: F1, veil: F4): B1 => {
  const band = f1(veil.z.mul(0.5).add(4));
  const left = mix(veil.z.add(band), FOOT, veil.x).sub(high).div(band);
  return veil.x
    .greaterThan(0.001)
    .and(high.greaterThan(FOOT))
    .and(left.lessThan(interleavedGradientNoise(screenCoordinate.xy))) as unknown as B1;
};

const TIGHT = 0.35;

export class Aisle {
  readonly #eye = uniform(new Vector3());
  readonly #bodies = [0, 1].map(() => ({
    at: uniform(new Vector3()),
    size: uniform(new Vector3(1, 1, 0)),
  }));

  aim(eye: Vector3, bodies: readonly Body[]): void {
    this.#eye.value.copy(eye);
    this.#bodies.forEach(({ at, size }, n) => {
      const body = bodies[n];
      size.value.z = body ? 1 : 0;
      if (!body) return;
      at.value.set(body.x, body.y + body.high * 0.52, body.z);
      size.value.set(body.wide * 0.55 + 2, body.high * 0.56 + 1.5, 1);
    });
  }

  blocks(at: F3, open: F1): B1 {
    const off = f3(at.sub(f3(this.#eye)));
    const inside = this.#bodies.map(({ at: body, size }) => {
      const line = f3(f3(body).sub(f3(this.#eye)));
      const full = f1(max(dot(line, line), 0.01));
      const along = f1(dot(off, line).div(full));
      const aside = f3(off.sub(line.mul(along)));
      const wide = f3(f3(size).mul(max(along, TIGHT)).mul(open));
      const near = vec2(aside.xz.length().div(wide.x), aside.y.div(wide.y)).length();
      const before = along.lessThan(float(1).sub(f3(size).x.mul(0.7).div(full.sqrt())));
      return near.lessThan(1).and(before).and(f3(size).z.greaterThan(0.5));
    });
    return inside.reduce((a, b) => a.or(b)) as unknown as B1;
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

export interface Surface {
  at: F3;
  out: F3;
  inset: F3;
  layers: F1;
  grow: Num;
}

export interface Bite {
  front: F1;
  away: F1;
  heart: F3;
}

export function bitten(state: LotState, lot: F1, surface: Surface, ragged: F1): Bite {
  const { at, out, inset, layers, grow } = surface;
  const center = f4(state.center(lot).toVar());
  const grid = f4(state.grid(lot).toVar());
  const from = f3(vec3(grid.x, center.z, grid.y));
  const span = f3(vec3(grid.z, center.w, grid.w));
  const p = f3(at.add(inset).toVar());
  p.xz.assign(p.xz.clamp(from.xz.add(0.3), center.xy.mul(2).sub(from.xz).sub(0.3)));
  const cell = f3(floor(p.sub(from).div(span)).toVar());
  const into = f3(p.sub(from).sub(cell.mul(span)).toVar());
  const one = f3(select(out.x.abs().greaterThan(0.5), vec3(0, 0, 1), vec3(1, 0, 0)));
  const two = f3(select(out.y.abs().greaterThan(0.5), vec3(0, 0, 1), vec3(0, 1, 0)));
  const sides = [one, two].map((axis) => {
    const [off, wide] = [dot(into, axis), dot(span, axis)];
    const near = f1(min(off, wide.sub(off)).toVar());
    return { near, cell: f3(cell.add(axis.mul(select(off.lessThan(wide.mul(0.5)), -1, 1)))) };
  });
  const middle = (of: F3): F3 => f3(from.add(of.add(0.5).mul(span)));
  const spots = [cell, ...sides.map((side) => side.cell)].map((each) => {
    const layer = (up: F3) => {
      const own = f3(each.add(up).toVar());
      const luck = dice1(own.x.add(own.z.mul(37)).add(90), own.y.add(40), lot);
      return {
        at: f3(middle(own).toVar()),
        reach: f1(luck.mul(0.42).add(0.8).mul(num(grow)).toVar()),
      };
    };
    return {
      layers: [layer(f3(vec3(0))), layer(f3(vec3(0, layers, 0)))],
      off: [0, 1].map(() => f1(float(FAR * 9).toVar())),
    };
  });
  const away = f1(float(FAR * 9).toVar());
  Loop({ start: int(0), end: int(state.head(lot).x), type: "int", condition: "<" }, ({ i }) => {
    const hole = f4(state.hole(lot, f1(float(i))).toVar());
    away.assign(min(away, at.sub(hole.xyz).length().sub(hole.w)));
    for (const { layers: two, off } of spots)
      two.forEach((layer, n) => {
        const far = layer.at.sub(hole.xyz).length().sub(hole.w.mul(layer.reach));
        off[n]!.assign(min(off[n]!, far));
      });
  });
  const kept = spots.map(({ off }) => f1(step(0, max(off[0]!, off[1]!)).toVar())) as [F1, F1, F1];
  const edge = sides.reduce(
    (least, { near }, n) => f1(min(least, mix(FAR, near, kept[n + 1]!.sub(kept[0]).abs()))),
    f1(float(FAR)),
  );
  return {
    front: f1(edge.mul(kept[0].mul(2).sub(1)).add(ragged)),
    away,
    heart: f3(middle(cell).sub(p)),
  };
}

export const raggedAt = (at: F2): F1 => {
  const [wide, close] = [flatGrain(f2At(at, 0.11), 0), flatGrain(f2At(at, 0.61), 0)];
  return f1(wide.x.sub(0.5).mul(2.6).add(close.w.sub(0.5).mul(0.7)));
};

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

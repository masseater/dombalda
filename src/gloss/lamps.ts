import {
  abs,
  dot,
  float,
  Fn,
  fract,
  fwidth,
  max,
  mix,
  smoothstep,
  uniform,
  vec2,
  vec3,
} from "three/tsl";
import { Vector2 } from "three/webgpu";
import { f1, f3, fading } from "./nodes.ts";
import type { F1, F3 } from "./nodes.ts";

export const LAMP = new Vector2(0, 1);
export const lampward = uniform(LAMP);
export const lampPower = uniform(1);

export const FIXTURE = { ceiling: 50, row: 62, panel: 5.2, tube: 1.1, pair: 2.6, half: 40, gap: 4 };

const PERIOD = (FIXTURE.half * 2 + FIXTURE.gap) as number;

type Lamps = (from: F3, ray: F3, blur: F1) => F1;

function lampsAt(ceiling: number, row: number): Lamps {
  return Fn(([from, ray, blur]: [F3, F3, F1]) => {
    const reach = float(ceiling).sub(from.y).div(max(ray.y, 0.06));
    const hit = from.xz.add(ray.xz.mul(reach));
    const across = f1(dot(hit, lampward));
    const along = f1(dot(hit, vec2(lampward.y, lampward.x.negate())));
    const soft = blur.mul(reach).mul(0.03).add(fwidth(across).mul(0.6)).add(0.14).min(row);
    const off = f1(abs(fract(across.div(row).add(0.5)).sub(0.5)).mul(row));
    const lit = (half: number, from0: F1) =>
      fading(f1(float(half).sub(soft)), f1(float(half).add(soft)), from0).mul(
        float(half).div(soft.mul(0.5).add(half)),
      );
    const panel = lit(FIXTURE.panel, off);
    const tube = lit(FIXTURE.tube, f1(abs(off.sub(FIXTURE.pair))));
    const end = f1(abs(fract(along.div(PERIOD).add(0.5)).sub(0.5)).mul(PERIOD));
    const seat = fading(f1(float(FIXTURE.half).sub(soft)), f1(float(FIXTURE.half).add(soft)), end);
    return f1(
      max(panel.mul(0.42), tube)
        .mul(seat)
        .mul(smoothstep(0.08, 0.4, ray.y)),
    );
  }) as unknown as Lamps;
}

export const overhead = lampsAt(FIXTURE.ceiling, FIXTURE.row);
export const nearby = lampsAt(21, 38);

export const TUBE = vec3(1.0, 1.0, 0.95);
export const ROOM = {
  tube: TUBE.mul(lampPower),
  ceiling: vec3(0.3, 0.26, 0.2).mul(mix(0.07, 1, lampPower)),
} as const;

export function lamped(color: F3, front: F1): F3 {
  const street = vec3(0.03, 0.03, 0.026).add(vec3(0.075, 0.08, 0.064).mul(front.max(0)));
  return f3(color.mul(mix(street, vec3(1, 1, 1), lampPower)));
}

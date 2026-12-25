import { abs, float, Fn, fract, max, smoothstep, vec3 } from "three/tsl";
import { f1 } from "./nodes.ts";
import type { F1, F3 } from "./nodes.ts";

const CEILING = 50;
const ROW = 46;
const PAIR = 4.6;
const WIDTH = 1.5;
const LENGTH = 84;
const JOINT = 3;

export const tubes = Fn(([from, ray, blur]: [F3, F3, F1]) => {
  const up = max(ray.y, 0.03);
  const reach = float(CEILING).sub(from.y).div(up);
  const x = from.x.add(ray.x.mul(reach));
  const z = from.z.add(ray.z.mul(reach));
  const row = abs(fract(z.div(ROW)).sub(0.5)).mul(ROW);
  const off = abs(row.sub(PAIR * 0.5));
  const soft = blur.mul(reach).mul(0.02).add(0.12);
  const tube = smoothstep(soft.add(WIDTH), float(WIDTH).sub(soft).max(0), off);
  const along = abs(fract(x.div(LENGTH).add(0.5)).sub(0.5)).mul(LENGTH);
  const edge = LENGTH / 2 - JOINT;
  const seat = smoothstep(soft.add(edge), float(edge).sub(soft), along);
  const spread = float(WIDTH).div(soft.add(WIDTH));
  return f1(
    tube
      .mul(seat)
      .mul(spread)
      .mul(smoothstep(0.02, 0.16, ray.y)),
  );
}) as unknown as (from: F3, ray: F3, blur: F1) => F1;

export const ROOM = {
  tube: vec3(1.0, 1.0, 0.94),
  ceiling: vec3(0.62, 0.6, 0.52),
  floor: vec3(0.42, 0.2, 0.13),
} as const;

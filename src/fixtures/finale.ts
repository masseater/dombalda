import { Vector3 } from "three/webgpu";
import { ease } from "#/math.ts";
import type { Way } from "./collapse.ts";

export interface Shot {
  eye: Vector3;
  to: Vector3;
  wide: number;
  tall: number;
}

const beat = (from: number, to: number, at: number): number => ease((at - from) / (to - from));
const blend = (from: number, to: number, share: number): number => from + (to - from) * share;

export function finale({ x, z }: { x: number; z: number }, way: Way, age: number): Shot {
  const out = Math.sign(x);
  const aside = Math.sign(way.z);
  const [opens, follows] = [beat(0.1, 1.7, age), beat(1.9, 4.5, age)];
  const far = blend(236, 212, beat(0, 6, age));
  return {
    eye: new Vector3(x - out * far, blend(44, 62, beat(0, 5, age)), z - aside * 5),
    to: new Vector3(
      x + way.x * 64 * follows,
      blend(blend(40, 80, opens), 26, follows),
      z + way.z * 64 * follows,
    ),
    wide: blend(33, 54, opens),
    tall: blend(46, 82, opens),
  };
}

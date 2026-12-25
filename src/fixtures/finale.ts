import { Vector3 } from "three/webgpu";
import { score, track } from "#/cast/index.ts";
import { clamp } from "#/math.ts";
import type { Way } from "./collapse.ts";

export interface Shot {
  eye: Vector3;
  to: Vector3;
  wide: number;
  tall: number;
}

const BACK = score("0:112 3.6:108 6.2:120:out");
const HIGH = score("0:17 6:15");
const YAW = score("0:0 0.5:0 1.5:6 2.6:10 4.2:22 6.5:26");
const HELD = score("0:1 0.5:1 1.5:0");
const PITCH = score("0:3 0.5:3 1.5:29 3:30 3.8:24 4.8:10 6.5:7");
const WIDE = score("0:32 0.5:32 1.5:72 3.6:74 5:66");
const TALL = score("0:46 0.5:46 1.4:78 3.6:80 5:70");
const ASIDE = 9;
const BEASTS = { near: 14, far: 30, over: 26, struck: 60 } as const;

const apart = (a: Way, b: Way): number => Math.hypot(a.x - b.x, a.z - b.z);

const crowded = (at: Way, feet: readonly Way[]): number =>
  Math.max(
    0,
    ...feet.map((foot) => clamp((BEASTS.far - apart(foot, at)) / (BEASTS.far - BEASTS.near), 0, 1)),
  );

function struck(spot: Way, feet: readonly Way[]): Way {
  const [first] = feet.toSorted((a, b) => apart(a, spot) - apart(b, spot));
  if (!first || apart(first, spot) > BEASTS.struck) return spot;
  return { x: (first.x + spot.x) / 2, z: (first.z + spot.z) / 2 };
}

export function finale(spot: Way, way: Way, age: number, feet: readonly Way[]): Shot {
  const [out, side] = [Math.sign(spot.x), Math.sign(way.z)];
  const [x, z] = [spot.x - out * track(age, BACK), spot.z - side * ASIDE];
  const first = struck(spot, feet);
  const held = Math.atan2((first.z - z) * side, (first.x - x) * out) * track(age, HELD);
  const [turned, pitch] = [YAW, PITCH].map((keys) => (track(age, keys) * Math.PI) / 180) as [
    number,
    number,
  ];
  const yaw = turned + held;
  const eye = new Vector3(x, track(age, HIGH) + BEASTS.over * crowded({ x, z }, feet), z);
  const to = new Vector3(
    out * Math.cos(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    side * Math.sin(yaw) * Math.cos(pitch),
  );
  return {
    eye,
    to: to.multiplyScalar(100).add(eye),
    wide: track(age, WIDE),
    tall: track(age, TALL),
  };
}

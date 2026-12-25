import {
  atan,
  cameraPosition,
  dot,
  float,
  max,
  mix as blend,
  normalize,
  normalWorld,
  positionWorld,
  pow,
  reflect,
  smoothstep,
  texture,
  vec2,
  vec3,
} from "three/tsl";
import { Mesh } from "three/webgpu";
import type { MeshBasicNodeMaterial } from "three/webgpu";
import {
  f1,
  f3,
  grainMap,
  lamped,
  mixPaint,
  nearby,
  paintOf,
  paints,
  ROOM,
  seen,
  soupAt,
} from "#/gloss/index.ts";
import { ball, block, geometryOf, joined, lathe, painted, placed, tube } from "#/mold/index.ts";
import type { Cast, Coat } from "#/mold/index.ts";

const STEEL = paintOf(0xb6bab9);
const SOOT = paintOf(0x3d3b37);
const GRIP = { spread: 0.33, reach: 10, tilt: 0.32, high: -0.3 };

const metal = (soot: number, shine = 1): Coat => painted(mixPaint(STEEL, SOOT, soot), shine);

function polished(radius: number): MeshBasicNodeMaterial {
  const { raw, shine } = paints();
  const spot = f3(positionWorld);
  const wide = f1(spot.xz.length());
  const rings = vec2(wide.add(spot.y).mul(0.37), atan(spot.z, spot.x).mul(0.6));
  const brushed = texture(grainMap(), rings).r.sub(0.5);
  const normal = f3(normalize(normalWorld.add(vec3(0, brushed.mul(0.3), 0))));
  const eye = f3(normalize(cameraPosition.sub(spot)));
  const ray = f3(reflect(eye.negate(), normal));
  const inward = smoothstep(0.1, -0.2, dot(normal.xz, spot.xz.div(wide)));
  const inside = inward.mul(smoothstep(radius + 1, radius, wide));
  const below = blend(vec3(0.4, 0.4, 0.37), soupAt(spot.xz).mul(0.8), inside);
  const room = blend(below, vec3(0.16, 0.14, 0.11), smoothstep(-0.4, 0.2, ray.y));
  const rising = f3(normalize(vec3(ray.x, max(ray.y, 0.42), ray.z)));
  const gleam = nearby(spot, rising, f1(blend(1.6, 0.3, smoothstep(0.4, 0.9, normal.y))));
  const fresnel = pow(float(1).sub(max(dot(normal, eye), 0)), 5);
  const shade = normal.y.mul(0.3).add(0.36);
  const body = lamped(f3(raw.mul(room.add(shade).add(brushed.mul(0.12)))), f1(normal.z));
  return seen(f3(blend(body, ROOM.tube, gleam.mul(shine).mul(fresnel.add(0.62)).clamp(0, 1))));
}

function grip(radius: number): Cast {
  const { spread, reach, tilt, high } = GRIP;
  const foot = (side: number): [number, number] => [
    Math.cos(spread * side) * radius,
    Math.sin(spread * side) * radius,
  ];
  const [x, z] = foot(1);
  const bar = tube(
    (v) => {
      const a = (v - 0.5) * Math.PI;
      const far = Math.abs(Math.cos(a)) ** 0.55 * reach;
      return [x - 0.4 + far, high + far * tilt, Math.sin(a) * z];
    },
    (v) => 1.05 - Math.sin(v * Math.PI) * 0.12,
    () => metal(0.06, 1.2),
    12,
    48,
  );
  const mount = (side: number) => {
    const [mx, mz] = foot(side);
    const plate = joined([
      block([0.5, 2, 3.6], 0.42, () => metal(0.16), 4),
      ...[-2.2, 2.2].map((along) =>
        placed(
          ball(0.95, () => metal(0, 1.4), 12),
          { at: [0.45, 0, along], size: [0.75, 1, 1] },
        ),
      ),
    ]);
    return placed(plate, { at: [mx, high, mz], turn: [0, -spread * side, 0] });
  };
  return joined([bar, mount(-1), mount(1)]);
}

export function vessel(radius: number): Mesh {
  const wall = lathe(
    [
      [radius - 1.3, -1.6],
      [radius - 0.5, -0.4],
      [radius - 0.1, 1.2],
      [radius + 0.1, 2.7],
      [radius + 0.5, 3.3],
      [radius + 1.5, 3.42],
      [radius + 2.5, 3.3],
      [radius + 2.75, 2.85],
      [radius + 2.2, 2.45],
      [radius + 1.05, 2.1],
      [radius + 0.7, 0],
      [radius - 0.7, -4.4],
      [radius - 2.6, -7.8],
      [radius - 5, -9.3],
    ],
    (_, v) => metal(v < 0.2 ? 0.8 - v * 3 : v > 0.74 ? (v - 0.74) * 3.4 : 0),
    180,
    4,
  );
  const right = grip(radius + 0.5);
  return new Mesh(
    geometryOf(joined([wall, right, placed(right, { turn: [0, Math.PI, 0] })])),
    polished(radius),
  );
}

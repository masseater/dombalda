import {
  attribute,
  cameraPosition,
  dot,
  float,
  max,
  mix,
  normalize,
  normalWorld,
  positionWorld,
  pow,
  reflect,
  smoothstep,
  uniform,
  vec3,
} from "three/tsl";
import { DoubleSide, MeshBasicNodeMaterial, Vector2 } from "three/webgpu";
import { f1, f3 } from "./nodes.ts";
import type { F1, F3 } from "./nodes.ts";
import { ROOM, tubes } from "./tubes.ts";

export const LAMP = new Vector2(0, 1);
const lampward = uniform(LAMP);

export interface Look {
  tint: F3;
  shine?: F1;
  blur?: F1;
  soak?: F1;
  normal?: F3;
}

export function lit(look: Look): F3 {
  const normal = look.normal ?? f3(normalWorld);
  const shine = look.shine ?? f1(float(1));
  const blur = look.blur ?? f1(float(0.35));
  const soak = look.soak ?? f1(float(0.35));
  const eye = normalize(cameraPosition.sub(positionWorld));
  const facing = max(dot(normal, eye), 0.001);
  const above = normal.y.mul(0.5).add(0.5);
  const lamp = pow(
    max(normal.y.mul(0.72).add(dot(normal.xz, lampward).mul(0.24)).add(0.28), 0),
    1.15,
  );
  const wrap = mix(lamp, above, soak);
  const shade = smoothstep(-0.9, 1.6, positionWorld.y).mul(0.4).add(0.6);
  const tint = look.tint;
  const deep = tint.mul(tint).mul(1.15);
  const body = mix(deep, tint, wrap).mul(wrap.mul(0.72).add(0.25)).mul(shade);
  const bounce = ROOM.floor.mul(tint).mul(max(normal.y.negate(), 0)).mul(0.5);
  const ray = reflect(eye.negate(), normal);
  const rim = pow(float(1).sub(facing), 4.5).mul(0.75).add(0.055).mul(shine);
  const gleam = tubes(f3(positionWorld), f3(ray), blur);
  const room = mix(ROOM.floor, ROOM.ceiling, smoothstep(-0.2, 0.7, ray.y));
  const coat = room.mul(rim).add(ROOM.tube.mul(gleam).mul(rim.mul(2.2).add(shine.mul(0.3))));
  return f3(body.add(bounce).add(coat));
}

export function glossed(look: Look): MeshBasicNodeMaterial {
  const material = new MeshBasicNodeMaterial();
  material.colorNode = lit(look);
  return material;
}

export function coated(blur = 0.3): MeshBasicNodeMaterial {
  const material = glossed({
    tint: f3(attribute("raw", "vec3")),
    shine: f1(attribute("shine", "float")),
    blur: f1(float(blur)),
  });
  material.side = DoubleSide;
  return material;
}

export function flat(color: readonly [number, number, number]): F3 {
  return f3(vec3(...color));
}

import {
  abs,
  attribute,
  cameraPosition,
  dot,
  float,
  max,
  mix,
  normalize,
  normalWorld,
  positionGeometry,
  positionWorld,
  pow,
  reflect,
  smoothstep,
  sRGBTransferOETF,
  texture,
  vec2,
  vec3,
} from "three/tsl";
import { DoubleSide, MeshBasicNodeMaterial } from "three/webgpu";
import type { Side } from "three/webgpu";
import { grainMap } from "./grain.ts";
import { lamped, lampward, nearby, ROOM } from "./lamps.ts";
import { f1, f2, f3, f4 } from "./nodes.ts";
import type { F1, F3, F4 } from "./nodes.ts";
import type { Paint } from "./palette.ts";
import { soupAt } from "./soup.ts";

export const SHINIEST = 2.55;

export interface Look {
  tint: F3;
  normal?: F3;
  shine?: F1;
  blur?: F1;
  fluff?: F1;
}

export interface Paints {
  raw: F3;
  done: F3;
  shine: F1;
  dyed: F1;
  loose: F1;
  beat: F1;
}

export function paints(): Paints {
  const raw = f4(attribute("raw", "vec4"));
  const done = f4(attribute("done", "vec4"));
  const loose = f4(attribute("loose", "vec4"));
  return {
    raw: f3(raw.rgb.mul(raw.rgb)),
    done: f3(done.rgb.mul(done.rgb)),
    shine: f1(raw.a.mul(SHINIEST)),
    dyed: f1(done.a),
    loose: f1(loose.x),
    beat: f1(loose.y),
  };
}

export function sprayed(scale: number): F4 {
  const at = positionGeometry.mul(scale);
  return f4(texture(grainMap(), f2(vec2(at.x.add(at.z.mul(0.73)), at.y.add(at.z.mul(0.41))))));
}

export function lit(look: Look): F3 {
  const coat = sprayed(0.21);
  const shine = look.shine ?? f1(float(1));
  const waver = vec3(coat.r.sub(0.5), 0, coat.g.sub(0.5)).mul(shine.mul(0.16));
  const normal = f3(normalize((look.normal ?? f3(normalWorld)).add(waver)));
  const eye = f3(normalize(cameraPosition.sub(positionWorld)));
  const facing = max(dot(normal, eye), 0.001);
  const soup = soupAt(f2(positionWorld.xz));
  const high = f1(positionWorld.y);
  const fluff = look.fluff ?? f1(float(0));
  const shade = normal.y.mul(0.56).add(dot(normal.xz, lampward).mul(0.3)).add(0.44).clamp(0, 1);
  const lamp = mix(shade, shade.mul(0.55).add(0.45), fluff);
  const tint = f3(look.tint.mul(sprayed(0.9).r.sub(0.5).mul(0.22).add(1)));
  const deep = tint
    .mul(tint)
    .mul(vec3(0.47, 0.41, 0.36))
    .add(tint.mul(0.06));
  const sunk = mix(
    smoothstep(-0.5, 1.5, high).mul(0.34).add(0.66),
    1,
    smoothstep(0.2, 0.9, normal.y),
  );
  const body = lamped(f3(mix(deep, tint, lamp).mul(sunk)), f1(normal.z));
  const under = float(0.5).sub(normal.y.mul(0.5));
  const bounce = lamped(soup, f1(float(0)))
    .mul(tint)
    .mul(under)
    .mul(float(1).sub(smoothstep(0, 3.4, high)))
    .mul(0.55);
  const fresnel = pow(float(1).sub(facing), 5).mul(0.9).add(0.06);
  const ray = f3(reflect(eye.negate(), normal));
  const gleam = nearby(f3(positionWorld), ray, look.blur ?? f1(float(0.3)));
  const room = mix(
    lamped(soup, f1(float(0))).mul(0.5),
    ROOM.ceiling,
    smoothstep(-0.15, 0.25, ray.y),
  );
  const wet = f1(gleam.mul(shine).mul(fresnel.mul(3.2).add(0.42)).clamp(0, 1));
  return f3(mix(body.add(bounce).add(room.mul(fresnel).mul(shine.min(1.2))), ROOM.tube, wet));
}

export function seen(color: F3, side: Side = DoubleSide): MeshBasicNodeMaterial {
  const material = new MeshBasicNodeMaterial();
  material.colorNode = f3(sRGBTransferOETF(color.max(0)));
  material.side = side;
  return material;
}

const coats = new Map<number, MeshBasicNodeMaterial>();

export function coated(blur = 0.3): MeshBasicNodeMaterial {
  const { raw, shine } = paints();
  const coat =
    coats.get(blur) ?? seen(lit({ tint: raw, shine: f1(abs(shine)), blur: f1(float(blur)) }));
  coats.set(blur, coat);
  return coat;
}

export function flat(color: Paint): F3 {
  return f3(vec3(...color));
}

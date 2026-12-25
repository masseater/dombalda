import { float, mix, smoothstep, texture, uniform, vec3 } from "three/tsl";
import {
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  RGBAFormat,
  UnsignedByteType,
} from "three/webgpu";
import { f1, f3 } from "./nodes.ts";
import type { F2, F3 } from "./nodes.ts";
import { PALETTE, paintOf } from "./palette.ts";

export const SOUP_SIDE = 176;
export const SHORE = 4;
export const STEEP = 0.5;

const HALVES = Uint16Array.from({ length: 4097 }, (_, at) => DataUtils.toHalfFloat(at / 2048 - 1));

export function halved(value: number): number {
  return HALVES[value <= -1 ? 0 : value >= 1 ? 4096 : Math.round(value * 2048 + 2048)]!;
}

function layer<Data extends Uint8Array | Uint16Array>(
  data: Data,
): { map: DataTexture; data: Data } {
  const type = data instanceof Uint16Array ? HalfFloatType : UnsignedByteType;
  const map = new DataTexture(data, SOUP_SIDE, SOUP_SIDE, RGBAFormat, type);
  map.magFilter = LinearFilter;
  map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return { map, data };
}

const CELLS = SOUP_SIDE * SOUP_SIDE * 4;

export const SOUP_LAYERS = {
  sea: layer(new Uint16Array(CELLS)),
  drift: layer(new Uint8Array(CELLS)),
  floor: layer(new Uint8Array(CELLS)),
};

export const soupSpan = uniform(1);

export function soupUv(spot: F2): F2 {
  return spot.div(soupSpan.mul(2)).add(0.5) as F2;
}

const RED = vec3(...paintOf(PALETTE.aka));
const WHITE = vec3(...paintOf(PALETTE.shiro));

export function soupAt(spot: F2): F3 {
  const shore = f1(texture(SOUP_LAYERS.sea.map, soupUv(spot)).r);
  return f3(mix(WHITE, RED, smoothstep(float(-0.08), float(0.08), shore)));
}

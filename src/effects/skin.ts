import {
  Fn,
  clamp,
  dot,
  exp,
  float,
  floor,
  hash,
  ivec2,
  log,
  max,
  mod,
  screenCoordinate,
  texture,
  uint,
  vec2,
  vec4,
} from "three/tsl";
import {
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RGBAFormat,
  RenderTarget,
  RepeatWrapping,
  UnsignedByteType,
} from "three/webgpu";
import type { Node, Texture, WebGPURenderer } from "three/webgpu";
import { bake, f1, f2, f4, grainTexture, type F1, type F2, type F4 } from "#/render/index.ts";

const SIZE = 256;
const STEEP = 6;
const SOFT = 7;
const LAYERS = [
  { count: 3, salt: 11, high: 0.4, slant: 0.46 },
  { count: 7, salt: 5003, high: 0.28, slant: 0.27 },
  { count: 15, salt: 9007, high: 0.12, slant: 0.09 },
] as const;
const WISPS = { high: 0.24, slant: 0.018 } as const;
const BENT = 0.11;

function domes(at: F2, count: number, salt: number): F1 {
  const p = f2(at.mul(count)).toVar();
  const cell = f2(floor(p)).toVar();
  let sum = f1(float(0));
  for (const y of [-1, 0, 1])
    for (const x of [-1, 0, 1]) {
      const own = ivec2(mod(cell.add(vec2(x, y)), count));
      const id = uint(own.y.mul(count).add(own.x).add(salt));
      const spot = vec2(hash(id), hash(id.add(uint(7919))));
      const wide = hash(id.add(uint(104729)))
        .mul(0.5)
        .add(0.75);
      const away = f2(vec2(x, y).add(spot).add(cell).sub(p));
      sum = f1(sum.add(exp(dot(away, away).div(wide.mul(wide)).mul(-SOFT))));
    }
  return f1(
    clamp(
      log(max(sum, 1e-6))
        .mul(1.05 / SOFT)
        .add(1),
      0,
      1,
    ),
  );
}

function height(spot: F2, share: "high" | "slant"): F1 {
  const [broad, fine] = [1, 2].map((n) => f4(texture(grainTexture(), spot.mul(n)))) as [F4, F4];
  const at = f2(spot.add(vec2(broad.x, fine.x).sub(0.5).mul(BENT)).toVar());
  const torn = f1(broad.w.mul(0.6).add(fine.w.mul(0.4)));
  let [sum, all, far] = [f1(torn.mul(WISPS[share])), f1(float(0)), 0];
  for (const layer of LAYERS) {
    const each = domes(at, layer.count, layer.salt);
    const swell = f1(far ? clamp(all.div(far), 0, 1).mul(0.8).add(0.4) : float(1));
    const lump = f1(each.mul(swell).toVar());
    all = f1(all.add(lump.mul(layer.high)).toVar());
    sum = f1(sum.add(lump.mul(layer[share])));
    far += layer.high;
  }
  return sum;
}

export function dustSkin(renderer: WebGPURenderer): Texture {
  const target = new RenderTarget(SIZE, SIZE, {
    format: RGBAFormat,
    type: UnsignedByteType,
    colorSpace: NoColorSpace,
    depthBuffer: false,
    generateMipmaps: true,
    magFilter: LinearFilter,
    minFilter: LinearMipmapLinearFilter,
    wrapS: RepeatWrapping,
    wrapT: RepeatWrapping,
  });
  bake(
    renderer,
    target,
    Fn(() => {
      const at = f2(screenCoordinate.xy.div(SIZE)).toVar();
      const step = 1.5 / SIZE;
      const here = f1(height(at, "slant")).toVar();
      const right = height(f2(at.add(vec2(step, 0))), "slant").sub(here);
      const down = height(f2(at.add(vec2(0, step))), "slant").sub(here);
      const slope = vec2(right, down).mul(STEEP).add(0.5);
      return vec4(height(at, "high"), clamp(slope, 0, 1), 1);
    })() as unknown as Node<"vec4">,
  );
  return target.texture;
}

import {
  Fn,
  cos,
  float,
  interleavedGradientNoise,
  lightShadowMatrix,
  screenCoordinate,
  select,
  sin,
  texture,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import type { DirectionalLight, Node } from "three/webgpu";
import { f1, type F1, type F3 } from "#/render/index.ts";
import { TAU } from "#/math.ts";

const BIAS = 0.0012;
const WIDE = 0.0035;

interface Compared {
  compare(depth: unknown): F1;
}

export function shaded(sun: DirectionalLight | null, at: F3, taps: number): F1 {
  if (!sun || !taps) return f1(float(1));
  return Fn(() => {
    const depth = sun.shadow.map?.depthTexture;
    if (!depth) return float(1);
    const seen = (lightShadowMatrix(sun) as unknown as { mul(v: unknown): Node<"vec4"> }).mul(
      vec4(at, 1),
    );
    const spot = vec3(seen.x, seen.y.oneMinus(), seen.z.sub(BIAS)).toVar();
    const turn = interleavedGradientNoise(screenCoordinate.xy).mul(TAU).toVar();
    const sum = Array.from({ length: taps }, (_, n) => {
      const far = Math.sqrt((n + 0.5) / taps) * WIDE;
      const way = turn.add(n * 2.39996);
      const own = texture(depth, spot.xy.add(vec2(cos(way), sin(way)).mul(far)));
      return (own as unknown as Compared).compare(spot.z);
    }).reduce((a, b) => f1(a.add(b)));
    const inside = spot.x
      .greaterThan(0)
      .and(spot.x.lessThan(1))
      .and(spot.y.greaterThan(0))
      .and(spot.y.lessThan(1));
    return select(inside, sum.div(taps), float(1));
  })() as unknown as F1;
}

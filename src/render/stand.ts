import {
  dot,
  float,
  Fn,
  If,
  max,
  mix,
  mrt,
  perspectiveDepthToViewZ,
  reference,
  screenUV,
  smoothstep,
  uniform,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import type { Camera, TextureNode } from "three/webgpu";
import { either, either2, either3, f1, f2, f3, type F1, type F2, type F3 } from "./node.ts";

export type Team = "friend" | "foe";

const SEEN = 0.02;
const RIM = {
  friend: { light: vec3(0.5, 0.78, 0.9), power: 0.55 },
  foe: { light: vec3(1.1, 0.2, 0.09), power: 0.85 },
};
const WAYS = [
  [1, 0],
  [0.71, 0.71],
  [0, 1],
  [-0.71, 0.71],
] as const;
const RINGS = [
  { wide: 1, power: 1 },
  { wide: 2.5, power: 0.3 },
] as const;
const APART = { least: 1.1, per: 0.02, limbs: 3.4 };
const UNDER = 0.45;
const FAINT = 0.12;

export const marked = (team: Team) =>
  mrt({ mark: vec4(team === "foe" ? 1 : 0, team === "friend" ? 1 : 0, 0, 1) });

export interface Standing {
  over(seen: F3): F3;
  size(wide: number, high: number): void;
}

export function standing(marks: TextureNode, depth: TextureNode, camera: Camera): Standing {
  const [near, end] = ["near", "far"].map((key) => reference(key, "float", camera));
  const px = uniform(vec2(0.001, 0.001) as never) as unknown as F2 & {
    value: { set(x: number, y: number): void };
  };
  const far = (at: F2): F1 =>
    f1(
      perspectiveDepthToViewZ(
        (depth.sample(at) as unknown as { r: F1 }).r,
        near as never,
        end as never,
      ).negate(),
    );
  return {
    size: (wide, high) => {
      const reach = Math.max(1, high / 760);
      px.value.set(reach / wide, reach / high);
    },
    over: (seen) =>
      f3(
        Fn(() => {
          const at = f2(vec2(screenUV).toVar());
          const c = f3(seen.toVar());
          const markAt = (spot: F2): F2 => (marks.sample(spot) as unknown as { rg: F2 }).rg;
          const mark = f2(markAt(at).toVar());
          const shown = f1(max(mark.x, mark.y).toVar());
          const hostile = mark.x.greaterThan(mark.y);
          const grey = f1(dot(c, vec3(0.3, 0.55, 0.15)).toVar());
          If(shown.greaterThan(SEEN), () => {
            const here = f1(far(at).toVar());
            const least = f1(max(APART.least, here.mul(APART.per)).toVar());
            const edge = f1(float(0).toVar());
            for (const { wide, power } of RINGS)
              for (const [x, y] of WAYS) {
                const way = f2(px.mul(vec2(x * wide, y * wide)).toVar());
                const [one, other] = [f2(at.add(way)), f2(at.sub(way))];
                const [p, q] = [f1(far(one).toVar()), f1(far(other).toVar())];
                const down = p.greaterThan(q);
                const beyond = f2(markAt(f2(either2(down, one, other))).toVar());
                const same = dot(beyond, mark).greaterThan(shown.mul(0.5));
                const own = either(same, APART.limbs, 1);
                const dip = p.add(q).sub(here.mul(2)).div(least.mul(own));
                const [low, high] = [mix(1, UNDER, (y + 1) / 2), mix(1, UNDER, (1 - y) / 2)];
                const lit = smoothstep(1, 2.5, dip)
                  .mul(either(down, low, high))
                  .mul(power);
                edge.assign(max(edge, lit));
              }
            const light = either3(hostile, RIM.foe.light, RIM.friend.light);
            const power = either(hostile, RIM.foe.power, RIM.friend.power);
            c.assign(mix(vec3(grey), c, 1.12).mul(1.1));
            c.assign(mix(c, max(c, light), edge.mul(mix(FAINT, power, shown))));
          }).Else(() => {
            c.assign(mix(vec3(grey), c, 0.88));
          });
          return c;
        })(),
      ),
  };
}

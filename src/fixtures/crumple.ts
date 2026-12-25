import { mix, sin, vec3 } from "three/tsl";
import type { Bend } from "#/cast/index.ts";
import { f1, f3 } from "#/render/index.ts";

export const crumple: Bend = (at, facing, { crush, seed }) => {
  const shift = seed.mul(41);
  const long = sin(at.x.mul(1.9).add(shift)).mul(0.5).add(0.5);
  const wide = sin(at.z.mul(3.1).add(at.x.mul(0.7)).add(shift))
    .mul(0.5)
    .add(0.5);
  const kept = f1(mix(1, long.mul(0.13).add(wide.mul(0.09)).add(0.12), crush));
  const buckled = f1(
    sin(at.x.mul(2.7).sub(at.y.mul(4)).add(shift))
      .mul(crush)
      .mul(0.16),
  );
  const spread = f1(crush.mul(at.y.mul(0.07).add(0.03)).add(1));
  return {
    at: f3(vec3(at.x.mul(spread).add(buckled), at.y.mul(kept), at.z.mul(spread).add(buckled))),
    facing: f3(
      vec3(
        facing.x.add(sin(at.x.mul(6).add(shift)).mul(crush).mul(0.5)),
        facing.y,
        facing.z.add(sin(at.z.mul(7).add(shift)).mul(crush).mul(0.5)),
      ),
    ),
  };
};

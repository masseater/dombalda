import {
  abs,
  clamp,
  dot,
  floor,
  max,
  mod,
  sign,
  smoothstep,
  step,
  time,
  vec2,
  vec3,
} from "three/tsl";
import { f1, f2, f3, lamps } from "#/render/index.ts";
import type { F1, F2, F3, F4 } from "#/render/index.ts";
import type { Openness } from "./openness.ts";
import { flatGrain, num } from "./tsl.ts";

const AVENUE = { every: 22, across: 13.6, high: 8.2, power: 1.9 } as const;
const STREET = { every: 66, across: 4.6, high: 5.5, power: 1.3 } as const;
const ROW = { from: 40, every: 24, last: 5, gap: 4, moved: 128 } as const;

const falling = (to: F3, high: number, normal: F3): F1 => {
  const far = f1(dot(to, to).toVar());
  const facing = max(dot(normal, to).div(far.sqrt()).mul(0.8).add(0.2), 0);
  const spread = f1(
    max(far.sub(high * high), 0)
      .div(30)
      .add(1)
      .toVar(),
  );
  return f1(facing.div(spread.mul(spread.sqrt())).mul(smoothstep(-1.5, 1, to.y)));
};

export const beside = (at: F3, normal: F3): F2 => f2(at.xz.add(normal.xz.mul(1.5)));

export function lamplight(seen: F4, at: F3, normal: F3): F3 {
  const side = sign(at.z);
  const az = f1(abs(at.z).toVar());
  const post = f1(floor(at.x.div(AVENUE.every).add(0.5)).toVar());
  const stands = step(0.5, mod(abs(post), 3)).mul(step(1.5, abs(post)));
  const onAvenue = falling(
    f3(
      vec3(
        post.mul(AVENUE.every).sub(at.x),
        at.y.negate().add(AVENUE.high),
        side.mul(az.negate().add(AVENUE.across)),
      ),
    ),
    AVENUE.high,
    normal,
  ).mul(stands);

  const street = clamp(floor(abs(at.x).div(STREET.every).add(0.5)), 1, 4)
    .mul(STREET.every)
    .mul(sign(at.x));
  const off = f1(at.x.sub(street).toVar());
  const place = f1(clamp(floor(az.sub(ROW.from).div(ROW.every).add(0.5)), 0, ROW.last).toVar());
  const lamp = (z: F1): F1 =>
    falling(
      f3(
        vec3(
          sign(off).mul(STREET.across).sub(off),
          at.y.negate().add(STREET.high),
          side.mul(z.sub(az)),
        ),
      ),
      STREET.high,
      normal,
    );
  const onStreet = lamp(f1(place.mul(ROW.every).add(ROW.from)))
    .mul(step(0.5, abs(place.sub(ROW.gap))))
    .add(lamp(num(ROW.moved)));

  const beat = flatGrain(f2(vec2(time.mul(0.17).add(at.x.mul(0.004)), at.z.mul(0.004)))).x;
  const fire = vec3(1, 0.37, 0.1)
    .mul(seen.z)
    .mul(beat.mul(1.1).add(0.45))
    .mul(lamps.mul(2.1).add(0.2));
  return f3(
    vec3(1, 0.72, 0.42)
      .mul(onAvenue.mul(AVENUE.power).add(onStreet.mul(STREET.power)))
      .mul(seen.w)
      .mul(lamps)
      .add(fire),
  );
}

export type Lit = (at: F3, normal: F3) => F3;

export const litBy =
  (open: Openness): Lit =>
  (at, normal) =>
    lamplight(open.seen(beside(at, normal)), at, normal);

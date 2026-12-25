import {
  abs,
  float,
  floor,
  fract,
  int,
  max,
  min,
  mix,
  mod,
  select,
  smoothstep,
  step,
  uniformArray,
  vec2,
  vec3,
} from "three/tsl";
import { Color, Vector4 } from "three/webgpu";
import { either, either3, f1, f2, f3, f4, lamps } from "#/render/index.ts";
import type { F1, F2, F3, F4 } from "#/render/index.ts";
import { ROOM } from "./styles.ts";
import { dice1 } from "./tsl.ts";

interface Interior {
  deep: number;
  span: number;
  lamp: number;
  shine: number;
  goods: number;
  wall: number;
  floor: number;
}

const INTERIORS: Record<keyof typeof ROOM, Interior> = {
  dark: { deep: 2, span: 1, lamp: 0, shine: 0, goods: 0, wall: 0x6b6862, floor: 0x4a4846 },
  home: { deep: 4.2, span: 1, lamp: 0.9, shine: 0, goods: 0.5, wall: 0xd6cdbb, floor: 0xa57f55 },
  office: { deep: 9, span: 4, lamp: 1.1, shine: 0, goods: 0.6, wall: 0xcfcfc8, floor: 0x5f6468 },
  shop: { deep: 5.5, span: 2, lamp: 1.5, shine: 0.55, goods: 1, wall: 0xe8e2d4, floor: 0xb9b2a5 },
  corridor: { deep: 1.4, span: 1, lamp: 1.1, shine: 0, goods: 0, wall: 0xd4cfc2, floor: 0x7f7d78 },
  hall: { deep: 6, span: 2, lamp: 1.2, shine: 0.16, goods: 0, wall: 0xcbb99a, floor: 0x9a958c },
  garage: { deep: 7, span: 2, lamp: 0.6, shine: 0, goods: 0.35, wall: 0x7d7b76, floor: 0x5b5a58 },
};

const packed = (): Vector4[] =>
  Object.values(INTERIORS).flatMap(({ deep, span, lamp, shine, goods, wall, floor: ground }) => {
    const [side, base] = [new Color(wall), new Color(ground)];
    return [
      new Vector4(deep, span, lamp, shine),
      new Vector4(side.r, side.g, side.b, goods),
      new Vector4(base.r, base.g, base.b, 0),
    ];
  });

export interface RoomView {
  kind: F1;
  at: F2;
  way: F3;
  cell: F2;
  spot: F2;
  seed: F1;
  lit: F1;
  day: F1;
}

export function rooms(): (view: RoomView) => F3 {
  const table = uniformArray<"vec4">(packed(), "vec4");
  return ({ kind, at, way, cell, spot, seed, lit, day }) => {
    const row = (n: number): F4 => f4(f4(table.element(int(kind).mul(3).add(n))).toVar());
    const [plan, side, base] = [row(0), row(1), row(2)];
    const wide = f1(cell.x.mul(plan.y).toVar());
    const x0 = f1(at.x.add(mod(spot.x, plan.y).mul(cell.x)).toVar());
    const high = f1(min(cell.y.sub(0.35), 3.4).toVar());
    const ahead = way.x.greaterThan(0);
    const above = way.y.greaterThan(0);
    const tx = f1(either(ahead, wide.sub(x0), x0).div(max(abs(way.x), 0.001)));
    const ty = f1(either(above, high.sub(at.y), at.y).div(max(abs(way.y), 0.001)));
    const tz = f1(plan.x.div(max(way.z.negate(), 0.02)));
    const t = f1(max(min(tx, min(ty, tz)), 0).toVar());
    const hit = f3(
      vec3(x0.add(way.x.mul(t)), at.y.add(way.y.mul(t)), way.z.mul(t).negate()).toVar(),
    );
    const flat = ty.lessThan(min(tx, tz));
    const back = tz.lessThan(min(tx, ty));
    const lampAt = f1(
      step(abs(fract(hit.z.div(2.6)).sub(0.4)), 0.07).mul(step(fract(hit.x.div(1.7)), 0.8)),
    );
    const desk = f2(floor(vec2(hit.x.div(1.7), hit.z.div(1.3))));
    const desks = dice1(desk.x.add(spot.x.mul(5)), desk.y, seed);
    const ground = f3(
      base.xyz.mul(mix(float(1), desks.mul(1.6).add(0.3), step(0.42, desks).mul(side.w))),
    );
    const shelf = f2(floor(vec2(hit.x.div(0.5), hit.y.div(0.42))));
    const pick = dice1(shelf.x.add(spot.x.mul(13)), shelf.y.add(spot.y.mul(7)), seed);
    const goods = f3(
      vec3(pick, dice1(shelf.x, shelf.y, 71), dice1(shelf.x, shelf.y, 113))
        .mul(0.75)
        .add(0.12),
    );
    const cabinet = f3(mix(vec3(0.3, 0.3, 0.3), goods, plan.w.mul(1.5).add(0.12).min(1)));
    const stocked = step(hit.y, float(1.3).add(pick.mul(0.9)))
      .mul(step(0.25, pick))
      .mul(side.w);
    const door = fract(hit.x.div(3.1));
    const isDoor = step(0.32, door)
      .mul(step(door, 0.62))
      .mul(step(hit.y, 2.02))
      .mul(step(ROOM.corridor - 0.5, kind))
      .mul(step(kind, ROOM.corridor + 0.5));
    const panel = f3(mix(vec3(0.3, 0.22, 0.16), vec3(0.16, 0.24, 0.26), step(0.5, dice1(seed, 3))));
    const wallAt = f3(mix(f3(mix(f3(side.xyz), cabinet, stocked)), panel, isDoor));
    const color = either3(
      flat,
      either3(above, vec3(0.7, 0.69, 0.66), ground),
      either3(back, wallAt, side.xyz.mul(0.8)),
    );
    const gloom = mix(float(0.42), float(0.05), smoothstep(0, plan.x, hit.z));
    const shone = f1(max(lit.mul(lamps), plan.w));
    const warm = f3(
      mix(
        vec3(1, 0.97, 0.9),
        vec3(1, 0.78, 0.5),
        step(0.5, dice1(spot.x, spot.y, 9)).mul(step(kind, 1.5)),
      ),
    );
    const lampLight = f3(warm.mul(shone).mul(plan.z));
    const glare = f3(
      warm
        .mul(lampAt)
        .mul(shone)
        .mul(2.2)
        .mul(select(flat.and(above), float(1), float(0))),
    );
    return f3(
      color
        .mul(
          f3(
            vec3(gloom.mul(day)).add(
              lampLight.mul(mix(float(0.75), float(0.4), hit.z.div(plan.x))),
            ),
          ),
        )
        .add(glare),
    );
  };
}

import {
  Fn,
  If,
  abs,
  bool,
  clamp,
  dot,
  equal,
  float,
  int,
  max,
  min,
  screenUV,
  select,
  smoothstep,
  textureSize,
  vec2,
  vec3,
} from "three/tsl";
import type { Node, TextureNode } from "three/webgpu";
import { f1, f2, f3, f4, type F1, type F2, type F3, type F4 } from "./node.ts";

type On = Node<"bool">;

const STRIDES = [1.5, 2, 2, 2, 4] as const;
const BEYOND = 8;
const FAINT = 0.0312;
const SLIGHT = 0.063;

export const luma = (c: F3): F1 => f1(dot(c, vec3(0.3, 0.59, 0.11)));

export function smooth(rough: TextureNode): F3 {
  return f3(
    Fn(() => {
      const px = f2(
        float(1)
          .div(vec2(textureSize(rough as never, int(0))))
          .toVar(),
      );
      const at = f2(vec2(screenUV).toVar());
      const read = (uv: F2): F1 =>
        f1((rough.sample(uv) as unknown as { level(n: number): F4 }).level(0).w);
      const four = (x: number): F4 =>
        f4(
          (rough.sample(at.add(px.mul(x))) as unknown as { gather(n: number): F4 })
            .gather(3)
            .toVar(),
        );
      const [a, b] = [four(-0.5), four(0.5)];
      const [w, m, n, nw, s, se, e] = [a.x, a.y, a.z, a.w, b.x, b.y, b.z].map(f1) as [
        F1,
        F1,
        F1,
        F1,
        F1,
        F1,
        F1,
      ];
      const [most, least] = [
        f1(max(max(s, e), max(n, w), m).toVar()),
        f1(min(min(s, e), min(n, w), m).toVar()),
      ];
      const contrast = f1(most.sub(least).toVar());
      If(contrast.greaterThanEqual(max(FAINT, most.mul(SLIGHT))), () => {
        const [ne, sw] = [
          f1(read(f2(at.add(px.mul(vec2(1, -1))))).toVar()),
          f1(read(f2(at.add(px.mul(vec2(-1, 1))))).toVar()),
        ];
        const around = s.add(e).add(n).add(w).mul(2).add(se).add(sw).add(ne).add(nw).div(12);
        const soft = smoothstep(0, 1, clamp(abs(around.sub(m)).div(contrast), 0, 1)).toVar();
        const bend = (p: F1, q: F1, c: F1): F1 => f1(abs(p.add(q).sub(c.mul(2))));
        const flat = bend(s, n, m)
          .mul(2)
          .add(bend(se, ne, e))
          .add(bend(sw, nw, w));
        const tall = bend(e, w, m)
          .mul(2)
          .add(bend(se, sw, s))
          .add(bend(ne, nw, n));
        const level = flat.greaterThanEqual(tall).toVar() as unknown as On;
        const pick = (p: unknown, q: unknown): F1 => f1(select(level, p as F1, q as F1));
        const [ahead, behind] = [f1(pick(s, e).toVar()), f1(pick(n, w).toVar())];
        const [rise, fall] = [f1(abs(ahead.sub(m)).toVar()), f1(abs(behind.sub(m)).toVar())];
        const back = rise.lessThan(fall).toVar() as unknown as On;
        const step = f1(
          pick(px.y, px.x)
            .mul(select(back, float(-1), float(1)))
            .toVar(),
        );
        const edge = f1(
          m
            .add(select(back, behind, ahead))
            .mul(0.5)
            .toVar(),
        );
        const enough = f1(max(rise, fall).mul(0.25).toVar());
        const across = f2(select(level, vec2(0, step), vec2(step, 0)));
        const along = f2(select(level, vec2(px.x, 0), vec2(0, px.y)).toVar());
        const line = f2(at.add(across.mul(0.5)).toVar());
        const walk = (way: 1 | -1): { far: F1; off: F1 } => {
          const far = f1(float(1).toVar());
          const seen = (): F1 => f1(read(f2(line.add(along.mul(far.mul(way))))).sub(edge));
          const off = f1(seen().toVar());
          const done = bool(abs(off).greaterThanEqual(enough)).toVar() as unknown as On & {
            assign(v: unknown): void;
          };
          for (const stride of STRIDES) {
            If(done.not(), () => {
              far.addAssign(stride);
              off.assign(seen());
              done.assign(abs(off).greaterThanEqual(enough));
            });
          }
          If(done.not(), () => void far.addAssign(BEYOND));
          return { far, off };
        };
        const [p, q] = [walk(1), walk(-1)];
        const near = p.far.lessThanEqual(q.far);
        const up = select(near, p.off, q.off).greaterThanEqual(0) as unknown as On;
        const same = equal(up as never, m.sub(edge).greaterThanEqual(0) as never) as unknown as On;
        const slide = select(
          same,
          float(0),
          float(0.5).sub(min(p.far, q.far).div(p.far.add(q.far))),
        );
        at.addAssign(across.mul(max(soft.mul(soft), slide)));
      });
      return (rough.sample(at) as unknown as { level(n: number): F4 }).level(0).xyz;
    })(),
  );
}

export function crisp(even: TextureNode, by: F1): F3 {
  const px = f2(float(1).div(vec2(textureSize(even as never, int(0)))));
  const read = (x: number, y: number): F3 =>
    f3(
      (even.sample(screenUV.add(px.mul(vec2(x, y)))) as unknown as { level(n: number): F4 }).level(
        0,
      ).xyz,
    );
  const here = f3(read(0, 0).toVar());
  const around = read(1, 0).add(read(-1, 0)).add(read(0, 1)).add(read(0, -1)).div(4);
  return f3(clamp(here.add(here.sub(around).mul(by)), 0, 1));
}

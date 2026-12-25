import {
  Fn,
  If,
  bool,
  clamp,
  float,
  int,
  ivec2,
  mix,
  mrt,
  normalView,
  packNormalToRGB,
  screenCoordinate,
  screenSize,
  screenUV,
  smoothstep,
  step,
  uniform,
  uniformArray,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import {
  Color,
  GreaterDepth,
  MeshBasicNodeMaterial,
  Vector3,
  Vector4,
  type Node,
  type PerspectiveCamera,
  type TextureNode,
} from "three/webgpu";
import { f3, type F1, type F3, type F4 } from "./node.ts";

type I1 = Node<"int">;

const CODES = 8;
export const GUEST = 4;
export const HIDDEN = 7;
const share = (code: number): number => code / CODES;

export const plainNormal = (): Node => vec4(packNormalToRGB(normalView), 1);
export const isMachine = (alpha: F1): F1 =>
  step(share(0.5), alpha).mul(step(alpha, share(HIDDEN - 0.5))) as unknown as F1;
export const stamped = (code: F1): ReturnType<typeof mrt> =>
  mrt({ normal: vec4(packNormalToRGB(normalView), code) });

export interface Pen {
  color: number;
  width: number;
  alpha: number;
  dark: number;
}

const DISC = [-3, -2, -1, 0, 1, 2, 3]
  .flatMap((y) => [-3, -2, -1, 0, 1, 2, 3].map((x) => [x, y, Math.hypot(x, y)] as const))
  .filter(([, , r]) => r > 0 && r < 3.2)
  .toSorted((a, b) => b[2] - a[2]);
const SCOUT = [
  [3, 0],
  [-3, 0],
  [0, 3],
  [0, -3],
  [2, 2],
  [-2, 2],
  [2, -2],
  [-2, -2],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
const OFF = 9e5;

const list = (n = CODES): Vector4[] => Array.from({ length: n }, () => new Vector4());

export class Marks {
  private readonly box = list();
  private readonly ink = list();
  private readonly pen = list();
  private readonly own = uniform(0, "int");
  private readonly boxes = uniformArray(this.box, "vec4");
  private readonly inks = uniformArray(this.ink, "vec4");
  private readonly pens = uniformArray(this.pen, "vec4");
  private readonly c = new Color();
  private readonly p = new Vector3();

  static code(slot: number): number {
    return share(slot + 1);
  }

  begin(slot: number): void {
    this.own.value = slot + 1;
    for (const v of this.box) v.set(2, 2, 2, 2);
  }

  put(code: number, pen: Pen, at: Vector3, r: number, camera: PerspectiveCamera): void {
    this.c.set(pen.color).convertLinearToSRGB();
    this.p.copy(at).applyMatrix4(camera.matrixWorldInverse);
    const far = -this.p.z;
    if (far < -r) return;
    const box = this.box[code]!;
    const fresh = box.x > box.z || box.x === 2;
    this.ink[code]!.set(this.c.r, this.c.g, this.c.b, pen.alpha);
    this.pen[code]!.set(
      pen.width,
      pen.dark,
      code === HIDDEN ? -OFF : fresh ? far : Math.min(far, this.pen[code]!.z),
      0,
    );
    if (far < r * 1.5) {
      box.set(0, 0, 1, 1);
      return;
    }
    const e = camera.projectionMatrix.elements;
    const [w, h] = [e[0]! / 2, e[5]! / 2];
    const [x, y] = [0.5 + (this.p.x / far) * w - e[8]! / 2, 0.5 - (this.p.y / far) * h + e[9]! / 2];
    const s = r / (far - r);
    if (fresh) box.set(x - s * w, y - s * h, x + s * w, y + s * h);
    else
      box.set(
        Math.min(box.x, x - s * w),
        Math.min(box.y, y - s * h),
        Math.max(box.z, x + s * w),
        Math.max(box.w, y + s * h),
      );
  }

  draw(base: F3, ids: TextureNode, away: F1): F3 {
    const read = (x: number, y: number, k: F1): I1 =>
      int(
        (ids.load(ivec2(screenCoordinate.xy.add(vec2(x, y).mul(k)))) as unknown as F4).w
          .mul(CODES)
          .add(0.5),
      ) as unknown as I1;
    return f3(
      Fn(() => {
        const out = vec3(base).toVar();
        const inside = bool(false).toVar();
        for (let i = 1; i < CODES; i++) {
          const b = this.boxes.element(i) as unknown as F4;
          inside.assign(
            inside.or(
              screenUV.x
                .greaterThan(b.x)
                .and(screenUV.y.greaterThan(b.y))
                .and(screenUV.x.lessThan(b.z))
                .and(screenUV.y.lessThan(b.w)),
            ),
          );
        }
        If(inside, () => {
          const k = clamp((screenSize as unknown as F4).y.div(1080), 0.7, 3) as unknown as F1;
          const here = read(0, 0, k).toVar();
          const other = (q: I1): Node<"bool"> =>
            q
              .greaterThan(0)
              .and(q.lessThan(CODES))
              .and(q.notEqual(this.own))
              .and(q.notEqual(here)) as unknown as Node<"bool">;
          const some = bool(false).toVar();
          If(here.notEqual(this.own), () => {
            for (const [x, y] of SCOUT) some.assign(some.or(other(read(x, y, k))));
          });
          If(some, () => {
            const who = int(0).toVar();
            const near = float(9).toVar();
            for (const [x, y, r] of DISC) {
              const q = read(x, y, k).toVar();
              const on = other(q as unknown as I1);
              who.assign(on.select(q, who));
              near.assign(on.select(float(r), near));
            }
            const pen = (this.pens.element(who) as unknown as F4).toVar();
            const ink = (this.inks.element(who) as unknown as F4).toVar();
            const taken = here.greaterThan(0).and(here.lessThan(HIDDEN));
            const depth = taken.select(
              (this.pens.element(here) as unknown as F4).z.sub(3),
              away.add(14),
            );
            If(who.greaterThan(0).and(depth.greaterThan(pen.z)), () => {
              const edge = (w: Node<"float">): F1 =>
                smoothstep(w.add(0.55), w.sub(0.45), near) as unknown as F1;
              out.assign(
                mix(out, vec3(0.07, 0.02, 0.06), edge(pen.x.add(1.1) as unknown as F1).mul(pen.y)),
              );
              out.assign(mix(out, ink.xyz, edge(pen.x as unknown as F1).mul(ink.w)));
            });
          });
        });
        return out;
      })(),
    );
  }
}

export function ghostMaterial(): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial({
    color: 0xff6a92,
    fog: false,
    depthWrite: false,
    depthFunc: GreaterDepth,
  });
  const grid = screenCoordinate.xy.floor();
  m.maskNode = grid.x.add(grid.y).mod(2).lessThan(1) as unknown as Node<"bool">;
  m.mrtNode = stamped(float(share(HIDDEN)) as unknown as F1);
  return m;
}

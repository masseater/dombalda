import {
  clamp,
  dot,
  float,
  length,
  luminance,
  max,
  mix,
  mrt,
  positionGeometry,
  smoothstep,
  texture,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { CustomBlending, DstColorFactor, ZeroFactor } from "three/webgpu";
import type { DataArrayTexture, DirectionalLight, Mesh } from "three/webgpu";
import { air, Batch, either3, f1, f2, f3, f4, grainTexture, type F4 } from "#/render/index.ts";
import type { Dice } from "./dice.ts";
import { shaded } from "./shaded.ts";

export const MARK = { crack: 0, crater: 1, scorch: 2, drag: 3, powder: 4, shade: 5 } as const;
export type Mark = (typeof MARK)[keyof typeof MARK];

interface Trace {
  kind: Mark;
  x: number;
  z: number;
  wide: number;
  long: number;
  face: number;
  age: number;
  flip: number;
  secs: number;
  deep: number;
}

interface Layer {
  most: number;
  list: Trace[];
}

const FLAT = [-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1];
const STAY = 45;
const LASTING = 3;
const FADE = 5;
const HIGH = 0.21;
const BRIGHTEST = 1.5;
const PALE = 0.55;
const LONGEST = 3.2;
const SETTLING = 1.8;
const RUN = 1.5;
const CUT = 0.12;

type Layered = { depth(n: unknown): F4 };

export class Scars {
  readonly mesh: Mesh;
  readonly #batch: Batch;
  readonly #dice: Dice;
  readonly #marks: Layer;
  readonly #veils: Layer;
  readonly #lasting: Layer;

  constructor(
    limit: number,
    marks: DataArrayTexture,
    light: DirectionalLight | null,
    dice: Dice,
    order: number,
  ) {
    this.#dice = dice;
    this.#marks = { most: limit, list: [] };
    this.#veils = { most: Math.ceil(limit / 2), list: [] };
    this.#lasting = { most: limit * LASTING, list: [] };
    const most = limit + this.#veils.most + this.#lasting.most;
    const batch = new Batch(most, 2, FLAT, [0, 2, 1, 0, 3, 2], order);
    const [A, B] = [batch.row(0), batch.row(1)];
    const m = batch.material;
    m.blending = CustomBlending;
    m.blendSrc = DstColorFactor;
    m.blendDst = ZeroFactor;
    const [c, s] = [A.w.cos(), A.w.sin()];
    const p = positionGeometry.xz;
    const along = p.x.mul(B.y);
    const across = p.y.mul(B.x.abs());
    const at = f3(
      vec3(A.x.add(along.mul(c)).sub(across.mul(s)), A.y, A.z.add(along.mul(s)).add(across.mul(c))),
    );
    m.positionNode = at;
    const side = f1(B.x.sign());
    const st = f2(vec2(p.x, p.y.mul(side)).mul(0.5).add(0.5));
    const drawn = f4((texture(marks, st) as unknown as Layered).depth(B.w.add(0.5).floor()));
    const lean = f2(drawn.yz.mul(2).sub(1).mul(vec2(1, side)));
    const flat = f2(vec2(lean.x.mul(c).sub(lean.y.mul(s)), lean.x.mul(s).add(lean.y.mul(c))));
    const rise = f1(max(float(1).sub(dot(flat, flat)), 0).sqrt());
    const facing = f1(max(dot(vec3(flat.x, rise, flat.y), f3(air.sun)), 0));
    const world = f3(varying(at, "vScar"));
    const sun = f1(luminance(f3(air.light)).mul(shaded(light, world, 1)));
    const dim = f1(luminance(f3(air.sky)).add(0.05));
    const even = f1(dim.add(sun.mul(max(air.sun.y, 0.05))));
    const relief = f1(dim.mul(rise.mul(0.6).add(0.4)).add(sun.mul(facing)).div(even));
    const soil = f3(mix(vec3(1, 1, 1), vec3(1.08, 0.9, 0.7), drawn.w));
    const tone = f3(soil.mul(drawn.x.mul(BRIGHTEST)).mul(clamp(relief, 0.15, 2.4)));
    const round = f1(smoothstep(1, 0.84, length(p)));
    const square = f1(smoothstep(1, 0.86, p.x.abs()).mul(smoothstep(1, 0.86, p.y.abs())));
    const edge = f1(mix(round, square, smoothstep(2.4, 2.6, B.w)));
    const worn = f4(texture(grainTexture(), world.xz.mul(0.011)));
    const soft = f1(smoothstep(1, 0.1, length(p)));
    const drift = f1(
      smoothstep(0.42, 0.95, worn.x.mul(0.8).add(soft.mul(0.75))).mul(
        smoothstep(1, 0.66, length(p)),
      ),
    );
    const powder = f3(vec3(1.04, 1, 0.93).mul(worn.w.mul(0.4).add(0.8)).mul(PALE).add(1));
    const lost = f1(sun.mul(max(air.sun.y, 0.05)).div(even));
    const veil = f1(smoothstep(0, 0.8, soft.mul(worn.x.mul(0.7).add(0.65))));
    const kind = B.w;
    const drawnOn = f3(mix(vec3(1, 1, 1), tone, edge));
    const strewn = f3(mix(vec3(1, 1, 1), powder, drift));
    const shade = f3(vec3(1, 1, 1).mul(lost.mul(veil).oneMinus()));
    const laid = either3(kind.lessThan(3.5), drawnOn, either3(kind.lessThan(4.5), strewn, shade));
    m.outputNode = vec4(mix(vec3(1, 1, 1), laid, B.z), float(1)) as unknown as F4;
    m.mrtNode = mrt({ normal: vec4(1, 1, 1, 1) });
    this.#batch = batch;
    this.mesh = batch.mesh;
  }

  add(kind: Mark, x: number, z: number, size: number, face = this.#dice.roll(0, 6.28)): void {
    const run = kind === MARK.drag;
    const [wide, long] = run ? [size * 0.6, size * RUN] : [size, size];
    this.#put(this.#marks, { kind, x, z, wide, long, face, secs: STAY, deep: 1 });
  }

  keep(kind: Mark, x: number, z: number, wide: number, long: number, face: number): void {
    this.#put(this.#lasting, { kind, x, z, wide, long, face, secs: Infinity, deep: 1 });
  }

  veil(x: number, y: number, z: number, size: number, secs: number, deep: number): void {
    const { x: sx, y: sy, z: sz } = air.sun.value;
    const slant = Math.min(LONGEST, 1 / Math.max(0.05, sy));
    const flat = Math.hypot(sx, sz) || 1;
    const far = (y * Math.min(slant * flat, LONGEST)) / flat;
    this.#put(this.#veils, {
      kind: MARK.shade,
      x: x - sx * far,
      z: z - sz * far,
      wide: size * 1.25,
      long: size * (0.75 + slant * 0.5),
      face: Math.atan2(sz, sx),
      secs,
      deep,
    });
  }

  #put({ list, most }: Layer, trace: Omit<Trace, "age" | "flip">): void {
    if (list.length >= most) list.shift();
    list.push({ ...trace, age: 0, flip: this.#dice.sign() });
  }

  step(secs: number): void {
    for (const { list } of [this.#marks, this.#veils, this.#lasting]) {
      let kept = 0;
      for (const s of list) {
        s.age += secs;
        if (s.age < s.secs) list[kept++] = s;
      }
      list.length = kept;
    }
  }

  write(): void {
    this.#batch.begin();
    for (const s of this.#lasting.list) this.#lay(s, Math.min(1, s.age / CUT), 1);
    const { list, most } = this.#marks;
    list.forEach((s, i) => {
      const old = (i + most - list.length + 1) / 6;
      const come = s.kind === MARK.powder ? s.age / SETTLING : 1;
      this.#lay(s, Math.min(1, come, (s.secs - s.age) / FADE, old), 1);
    });
    for (const s of this.#veils.list) {
      const t = s.age / s.secs;
      const passing = (Math.min(1, s.age / 0.25) * s.deep) / (1 + (t / 0.26) ** 2.2);
      this.#lay(s, passing, 0.6 + 0.6 * (1 - Math.exp(-5 * t)));
    }
    this.#batch.end();
  }

  #lay({ x, z, face, wide, long, flip, kind }: Trace, k: number, grown: number): void {
    const high = HIGH + this.#batch.count * 0.0004;
    this.#batch.put([x, high, z, face], [wide * flip * grown, long * grown, k, kind]);
  }

  clear(): void {
    for (const { list } of [this.#marks, this.#veils, this.#lasting]) list.length = 0;
  }
}

import {
  float,
  length,
  mix,
  positionGeometry,
  smoothstep,
  texture,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { CustomBlending, DstColorFactor, ZeroFactor } from "three/webgpu";
import type { Mesh } from "three/webgpu";
import { Batch, f1, f4, grainTexture, type F4 } from "#/render/index.ts";
import type { Dice } from "./dice.ts";

export const MARK = { crack: 0, crater: 1, scorch: 2, drag: 3 } as const;
export type Mark = (typeof MARK)[keyof typeof MARK];

interface Trace {
  kind: Mark;
  x: number;
  z: number;
  size: number;
  long: number;
  face: number;
  age: number;
  stay: number;
  seed: number;
}

const FLAT = [-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1];
const FADE = 5;
const HIGH = 0.21;

export class Scars {
  readonly mesh: Mesh;
  readonly #limit: number;
  readonly #batch: Batch;
  readonly #dice: Dice;
  readonly #list: Trace[] = [];

  constructor(limit: number, dice: Dice, order: number) {
    this.#limit = limit;
    this.#dice = dice;
    const batch = new Batch(limit, 2, FLAT, [0, 2, 1, 0, 3, 2], order);
    const [A, B] = [batch.row(0), batch.row(1)];
    const m = batch.material;
    m.blending = CustomBlending;
    m.blendSrc = DstColorFactor;
    m.blendDst = ZeroFactor;
    const [c, s] = [A.w.cos(), A.w.sin()];
    const p = positionGeometry.xz;
    const along = p.x.mul(B.y);
    const across = p.y.mul(B.x);
    m.positionNode = vec3(
      A.x.add(along.mul(c)).sub(across.mul(s)),
      A.y,
      A.z.add(along.mul(s)).add(across.mul(c)),
    );
    const grain = f4(texture(grainTexture(), vec2(p.mul(0.31).add(vec2(B.w, B.w.mul(3.1))))));
    const blot = f1(
      smoothstep(1, 0.35, length(p).add(grain.x.sub(0.5).mul(0.8)).add(grain.w.sub(0.5).mul(0.6))),
    );
    const k = f1(blot.mul(smoothstep(1, 0.7, length(p))).mul(B.z));
    m.outputNode = vec4(mix(vec3(1, 1, 1), vec3(0.3, 0.27, 0.24), k), float(1)) as unknown as F4;
    this.#batch = batch;
    this.mesh = batch.mesh;
  }

  add(kind: Mark, x: number, z: number, size: number, face = this.#dice.roll(0, 6.28)): void {
    if (this.#list.length >= this.#limit) this.#list.shift();
    const long = kind === MARK.drag ? size * 1.6 : size;
    const wide = kind === MARK.drag ? size * 0.5 : size;
    this.#list.push({
      kind,
      x,
      z,
      size: wide,
      long,
      face,
      age: 0,
      stay: 45,
      seed: this.#dice.roll(),
    });
  }

  step(secs: number): void {
    let kept = 0;
    for (const s of this.#list) {
      s.age += secs;
      if (s.age < s.stay) this.#list[kept++] = s;
    }
    this.#list.length = kept;
  }

  write(): void {
    this.#batch.begin();
    this.#list.forEach((s, i) => {
      const k = Math.min(1, (s.stay - s.age) / FADE, (i + this.#limit - this.#list.length + 1) / 6);
      this.#batch.put([s.x, HIGH + i * 0.0004, s.z, s.face], [s.size, s.long, k, s.seed]);
    });
    this.#batch.end();
  }

  clear(): void {
    this.#list.length = 0;
  }
}

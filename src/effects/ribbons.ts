import {
  abs,
  attribute,
  cameraPosition,
  clamp,
  cross,
  normalize,
  smoothstep,
  texture,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh } from "three/webgpu";
import { f1, f3, f4, grainTexture, shining, type Air, type F4, type V } from "#/render/index.ts";

export interface Knot {
  at: V;
  wide: number;
  tint: V;
  alpha: number;
}

export const SOFT = 0;
export const HOT = 1;

export class Ribbons {
  readonly mesh: Mesh;
  readonly #limit: number;
  readonly #rows: readonly Float32Array[];
  readonly #attrs: readonly BufferAttribute[];
  readonly #links: Uint32Array;
  readonly #index: BufferAttribute;
  readonly #shape = new BufferGeometry();
  #knots = 0;
  #corners = 0;

  constructor(limit: number, air: Air, order: number) {
    this.#limit = limit;
    this.#rows = [0, 1, 2, 3].map(() => new Float32Array(limit * 4));
    this.#links = new Uint32Array(limit * 3);
    this.#attrs = this.#rows.map((row, i) => {
      const each = new BufferAttribute(row, 4);
      each.setUsage(DynamicDrawUsage);
      this.#shape.setAttribute(`r${i}`, each);
      return each;
    });
    this.#shape.setAttribute("position", new BufferAttribute(new Float32Array(limit * 3), 3));
    this.#index = new BufferAttribute(this.#links, 1);
    this.#index.setUsage(DynamicDrawUsage);
    this.#shape.setIndex(this.#index);
    const material = shining();
    const [A, B, C, D] = [0, 1, 2, 3].map((i) => f4(attribute(`r${i}`, "vec4"))) as [
      F4,
      F4,
      F4,
      F4,
    ];
    const side = f3(normalize(cross(B.xyz.add(vec3(0.00001, 0, 0)), cameraPosition.sub(A.xyz))));
    const at = f3(A.xyz.add(side.mul(A.w.mul(B.w))));
    material.positionNode = at;
    const tone = f4(varying(C, "vRibbon"));
    const across = f1(varying(B.w, "vRibbonAcross"));
    const [run, hot, seed] = [D.x, D.y, D.z].map((n, i) => f1(varying(n, `vRibbonBy${i}`))) as [
      ReturnType<typeof f1>,
      ReturnType<typeof f1>,
      ReturnType<typeof f1>,
    ];
    const cloth = f4(
      texture(grainTexture(), vec2(run.mul(0.018).add(seed), across.mul(0.16).add(seed.mul(3)))),
    );
    const torn = f1(
      smoothstep(
        0.3,
        0.75,
        cloth.x.mul(0.6).add(cloth.w.mul(0.4)).add(0.35).sub(abs(across).mul(0.55)),
      ),
    );
    const wire = f1(smoothstep(1, 0.1, abs(across)));
    const shape = f1(
      torn
        .mul(smoothstep(1, 0.5, abs(across)))
        .mul(hot.oneMinus())
        .add(wire.mul(hot)),
    );
    const mist = f1(varying(air.fade(at), "vRibbonMist"));
    const k = f1(clamp(tone.w.mul(shape), 0, 1).mul(mist.mul(0.6).oneMinus()));
    material.outputNode = vec4(tone.xyz.mul(k), k.mul(hot.mul(0.6).oneMinus())) as unknown as F4;
    this.mesh = new Mesh(this.#shape, material);
    this.mesh.visible = this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
  }

  begin(): void {
    this.#knots = this.#corners = 0;
  }

  lay(knots: readonly Knot[], style: typeof SOFT | typeof HOT, seed: number): void {
    const n = knots.length;
    if (n < 2 || this.#knots + n * 2 > this.#limit) return;
    const [place, way, tone, by] = this.#rows as [
      Float32Array,
      Float32Array,
      Float32Array,
      Float32Array,
    ];
    let j = this.#knots * 4;
    let run = 0;
    for (let i = 0; i < n; i++) {
      const { at, wide, tint, alpha } = knots[i]!;
      const from = knots[Math.max(0, i - 1)]!.at;
      const to = knots[Math.min(n - 1, i + 1)]!.at;
      run += i ? Math.hypot(at[0] - from[0], at[1] - from[1], at[2] - from[2]) : 0;
      for (const side of [1, -1]) {
        place.set([at[0], at[1], at[2], wide], j);
        way.set([to[0] - from[0], to[1] - from[1], to[2] - from[2], side], j);
        tone.set([tint[0], tint[1], tint[2], alpha], j);
        by.set([run, style, seed, 0], j);
        j += 4;
      }
      if (!i) continue;
      const d = this.#knots + i * 2;
      this.#links.set([d - 2, d - 1, d, d - 1, d + 1, d], this.#corners);
      this.#corners += 6;
    }
    this.#knots += n * 2;
  }

  end(): void {
    this.mesh.visible = this.#corners > 0;
    this.#shape.setDrawRange(0, this.#corners);
    if (!this.#corners) return;
    for (const each of this.#attrs) {
      each.clearUpdateRanges();
      each.addUpdateRange(0, this.#knots * 4);
      each.needsUpdate = true;
    }
    this.#index.clearUpdateRanges();
    this.#index.addUpdateRange(0, this.#corners);
    this.#index.needsUpdate = true;
  }
}

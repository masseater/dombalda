import {
  cameraPosition,
  clamp,
  cross,
  float,
  length,
  max,
  normalize,
  smoothstep,
  varying,
  vec3,
  vec4,
} from "three/tsl";
import type { Mesh, Vector3 } from "three/webgpu";
import {
  air,
  billboard,
  either,
  either3,
  f1,
  f3,
  power,
  type Batch,
  type F4,
  type V,
} from "#/render/index.ts";
import type { Dice } from "./dice.ts";
import { farFrom, kept } from "./near.ts";

export interface Spark {
  at: V;
  way: V;
  size: number;
  secs: number;
  tint?: V;
  drag?: number;
  fall?: number;
}

interface Flying {
  whole: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  secs: number;
  age: number;
  drag: number;
  fall: number;
  heat: number;
}

interface Glow {
  at: V;
  size: number;
  tint: V;
  secs: number;
  age: number;
}

const SHUTTER = 1 / 26;
const FINE = 0.0011;
const DAZZLE = 0.02;
const WHITE: V = [13, 9.2, 5];
const GOLD: V = [9, 4.1, 1];
const RED: V = [2.6, 0.5, 0.05];

export class Glints {
  readonly mesh: Mesh;
  readonly #limit: number;
  readonly #batch: Batch;
  readonly #dice: Dice;
  readonly #sparks: Flying[] = [];
  readonly #glows: Glow[] = [];

  constructor(limit: number, dice: Dice, order: number) {
    this.#limit = limit;
    this.#dice = dice;
    const {
      batch,
      rows: [A, B, C, D],
      axes: [right, up],
      corner: q,
    } = billboard(limit, order);
    const line = C.x.greaterThan(0.5);
    const span = max(length(D.xyz), 0.0001);
    const axis = f3(D.xyz.div(span));
    const eye = f3(normalize(cameraPosition.sub(A.xyz)));
    const flank = f3(normalize(cross(axis, eye).add(vec3(0.0001, 0, 0))));
    const reach = max(span, A.w);
    const streak = f3(axis.mul(q.y.sub(1).mul(0.5).mul(reach)).add(flank.mul(q.x.mul(A.w))));
    const round = f3(right.mul(q.x).add(up.mul(q.y)).mul(A.w));
    const at = f3(A.xyz.add(either3(line, streak, round)));
    batch.material.positionNode = at;
    const r = f1(length(q));
    const orb = f1(
      power(clamp(float(1).sub(r), 0, 1), 2.4).add(
        power(clamp(float(1).sub(r.mul(2.6)), 0, 1), 1.4).mul(2.2),
      ),
    );
    const needle = f1(
      power(clamp(float(1).sub(q.x.abs()), 0, 1), 1.3)
        .mul(smoothstep(-1, 0.7, q.y))
        .mul(smoothstep(1, 0.94, q.y)),
    );
    const mist = f1(varying(air.fade(at), "vGlintMist"));
    const k = f1(
      either(line, needle, orb)
        .mul(B.w)
        .mul(float(1).sub(mist.mul(0.5))),
    );
    batch.material.outputNode = vec4(B.xyz.mul(k), clamp(k.mul(D.w), 0, 1)) as unknown as F4;
    this.#batch = batch;
    this.mesh = batch.mesh;
  }

  spark({ at, way, size, secs, drag = 1.7, fall = 15 }: Spark, whole = true): void {
    if (this.#sparks.length >= this.#limit - 40) this.#sparks.shift();
    const [x, y, z] = at;
    const [vx, vy, vz] = way;
    const heat = this.#dice.roll(0.5, 1);
    this.#sparks.push({ x, y, z, vx, vy, vz, size, secs, drag, fall, heat, whole, age: 0 });
  }

  glow(at: V, size: number, tint: V, secs: number): void {
    this.#glows.push({ at, size, tint, secs, age: 0 });
    if (this.#glows.length > 40) this.#glows.shift();
  }

  #scattered({ x, z, vx, vz, size, secs, age }: Flying, speed: number): void {
    const dice = this.#dice;
    for (let n = 0; n < 2; n++) {
      const [dx, dy, dz] = dice.way();
      this.spark(
        {
          at: [x, 0.15, z],
          way: [
            vx * 0.5 + dx * speed * 0.4,
            Math.abs(dy) * speed * 0.5,
            vz * 0.5 + dz * speed * 0.4,
          ],
          size: size * 0.7,
          secs: Math.min(0.24, (secs - age) * dice.roll(0.4, 0.8)),
        },
        false,
      );
    }
  }

  step(secs: number): void {
    let kept = 0;
    const struck: (() => void)[] = [];
    for (const s of this.#sparks) {
      s.age += secs;
      if (s.age >= s.secs) continue;
      const keep = Math.exp(-s.drag * secs);
      s.vx *= keep;
      s.vy = s.vy * keep - s.fall * secs;
      s.vz *= keep;
      s.x += s.vx * secs;
      s.y += s.vy * secs;
      s.z += s.vz * secs;
      if (s.y < 0.1 && s.vy < 0) {
        const speed = -s.vy;
        if (s.whole && speed > 12)
          struck.push(() => {
            this.#scattered(s, speed);
          });
        s.whole = false;
        s.y = 0.1;
        s.vy *= -0.38;
        s.vx *= 0.72;
        s.vz *= 0.72;
      }
      this.#sparks[kept++] = s;
    }
    this.#sparks.length = kept;
    for (const scatter of struck) scatter();
    kept = 0;
    for (const s of this.#glows) {
      s.age += secs;
      if (s.age < s.secs) this.#glows[kept++] = s;
    }
    this.#glows.length = kept;
  }

  write(eye: Vector3): void {
    const batch = this.#batch;
    batch.begin();
    const wide = ({ at, size }: Glow): number =>
      (size / Math.hypot(at[0] - eye.x, at[1] - eye.y, at[2] - eye.z)) ** 2;
    const calm = Math.min(1, DAZZLE / this.#glows.reduce((sum, s) => sum + wide(s), 1e-9));
    for (const s of this.#glows) {
      const t = s.age / s.secs;
      batch.put(
        [s.at[0], s.at[1], s.at[2], s.size * Math.sqrt(calm)],
        [s.tint[0], s.tint[1], s.tint[2], (1 - t) ** 1.6],
        [0, 0, t, 0],
        [0, 0, 0, 0.35],
      );
    }
    for (const s of this.#sparks) {
      const t = s.age / s.secs;
      const far = farFrom(eye, s);
      const shown = kept(far);
      if (shown <= 0) continue;
      const cool = Math.min(1, t * 1.5 * (1.4 - s.heat * 0.6));
      const [from, to] = cool < 0.4 ? [WHITE, GOLD] : [GOLD, RED];
      const k = cool < 0.4 ? cool / 0.4 : (cool - 0.4) / 0.6;
      const thin = Math.max(s.size, far * FINE);
      const dim = Math.min(1, (s.size / thin) * 1.4) * (1 - t ** 4) * shown;
      batch.put(
        [s.x, s.y, s.z, thin],
        [
          from[0] + (to[0] - from[0]) * k,
          from[1] + (to[1] - from[1]) * k,
          from[2] + (to[2] - from[2]) * k,
          dim,
        ],
        [1, 0, t, 0],
        [s.vx * SHUTTER, s.vy * SHUTTER, s.vz * SHUTTER, 0.7],
      );
    }
    batch.end();
  }

  clear(): void {
    this.#sparks.length = this.#glows.length = 0;
  }
}

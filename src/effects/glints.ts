import {
  cameraPosition,
  clamp,
  cross,
  float,
  length,
  max,
  mix,
  normalize,
  smoothstep,
  texture,
  varying,
  vec2,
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
  f2,
  f3,
  f4,
  grainTexture,
  power,
  type Batch,
  type F1,
  type F2,
  type F3,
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
  drag?: number;
  fall?: number;
  trace?: number;
  soot?: number;
}

interface Flying extends Required<Omit<Spark, "at" | "way">> {
  whole: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  heat: number;
}

export interface Flare {
  at: V;
  size: number;
  secs: number;
  ahead: number;
}

interface Flaring extends Flare {
  age: number;
  seed: number;
  fresh: boolean;
}

const SHUTTER = 1 / 26;
const FINE = 0.0011;
const DAZZLE = 0.05;
const NEARER = 0.45;
const BROAD = 2.6;
const WHITE: V = [15, 11.5, 7];
const GOLD: V = [7, 2.7, 0.32];
const RED: V = [2.6, 0.38, 0.03];

const ramp = (cool: number): V => {
  const [from, to, k] =
    cool < 0.35 ? [WHITE, GOLD, cool / 0.35] : [GOLD, RED, (cool - 0.35) / 0.65];
  return [
    from[0] + (to[0] - from[0]) * k,
    from[1] + (to[1] - from[1]) * k,
    from[2] + (to[2] - from[2]) * k,
  ];
};

function splash(q: F2, seed: F1, age: F1): readonly [F3, F1] {
  const r = f1(max(length(q), 0.001));
  const way = f2(q.div(r));
  const [slow, fine] = [0.1, 0.27].map((wide, n) =>
    f4(texture(grainTexture(), way.mul(wide).add(vec2(seed.mul(1 + n), seed.mul(3.7))))),
  ) as [F4, F4];
  const ragged = f1(slow.x.mul(0.5).add(fine.w.mul(0.5)));
  const long = f1(mix(float(0.26), float(1), smoothstep(0.34, 0.74, ragged)));
  const tongue = f1(clamp(float(1).sub(r.div(long)), 0, 1));
  const heart = f1(clamp(float(1).sub(r.mul(2.5)), 0, 1));
  const heat = f1(clamp(tongue.mul(0.95).add(heart.mul(0.9)).sub(age.mul(0.35)), 0, 1));
  const white = smoothstep(age.mul(0.4).add(0.3), age.mul(0.4).add(0.62), heat);
  const halo = f1(power(clamp(float(1).sub(r), 0, 1), 3).mul(0.8));
  const glare = f3(
    mix(
      vec3(...GOLD)
        .mul(heat)
        .mul(0.8),
      vec3(...WHITE),
      white,
    )
      .add(vec3(2.2, 0.75, 0.14).mul(halo))
      .mul(float(1).sub(age.mul(0.55))),
  );
  return [glare, f1(smoothstep(0.02, 0.3, heat))];
}

export class Glints {
  readonly mesh: Mesh;
  readonly #limit: number;
  readonly #batch: Batch;
  readonly #dice: Dice;
  readonly #sparks: Flying[] = [];
  readonly #flares: Flaring[] = [];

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
    const streak = f3(
      axis.mul(q.y.sub(1).mul(0.5).mul(reach)).add(flank.mul(q.x.mul(A.w).mul(BROAD))),
    );
    const round = f3(right.mul(q.x).add(up.mul(q.y)).mul(A.w));
    const at = f3(A.xyz.add(either3(line, streak, round)));
    batch.material.positionNode = at;
    const along = f1(q.y.mul(0.5).add(0.5));
    const taper = f1(mix(float(0.3), float(1), along));
    const core = f1(
      power(clamp(float(1).sub(q.x.abs().mul(BROAD).div(taper)), 0, 1), 1.15)
        .mul(smoothstep(0, 0.8, along))
        .mul(smoothstep(1, 0.95, along)),
    );
    const soot = f1(
      power(clamp(float(1).sub(q.x.abs()), 0, 1), 1.4)
        .mul(smoothstep(0, 0.55, along))
        .mul(smoothstep(1, 0.9, along))
        .mul(C.w),
    );
    const mist = f1(varying(air.fade(at), "vGlintMist"));
    const clear = f1(float(1).sub(mist.mul(0.5)));
    const hue = f3(mix(B.xyz.mul(vec3(0.8, 0.4, 0.2)), B.xyz, smoothstep(0.2, 0.95, along)));
    const [glare, body] = splash(f2(q), f1(C.y), f1(C.z));
    const fade = f1(B.w.mul(clear));
    batch.material.outputNode = vec4(
      either3(line, f3(hue.mul(core)), glare).mul(fade),
      either(line, f1(clamp(core.mul(0.85).add(soot), 0, 1)), body).mul(B.w),
    ) as unknown as F4;
    this.#batch = batch;
    this.mesh = batch.mesh;
  }

  spark(
    { at, way, size, secs, drag = 1.7, fall = 15, trace = SHUTTER, soot = 0 }: Spark,
    whole = true,
  ): void {
    if (this.#sparks.length >= this.#limit - 40) this.#sparks.shift();
    const [x, y, z] = at;
    const [vx, vy, vz] = way;
    const own = { size, secs, drag, fall, trace, soot, whole };
    this.#sparks.push({ x, y, z, vx, vy, vz, ...own, heat: this.#dice.roll(0.5, 1), age: 0 });
  }

  flare(flare: Flare): void {
    this.#flares.push({ ...flare, age: 0, seed: this.#dice.roll(), fresh: true });
    if (this.#flares.length > 40) this.#flares.shift();
  }

  #scattered({ x, z, vx, vz, size, secs, age, soot }: Flying, speed: number): void {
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
          size: size * 0.6,
          secs: Math.min(0.24, (secs - age) * dice.roll(0.4, 0.8)),
          soot: soot * 0.6,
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
    for (const s of this.#flares) {
      if (!s.fresh) s.age += secs;
      s.fresh = false;
      if (s.age < s.secs) this.#flares[kept++] = s;
    }
    this.#flares.length = kept;
  }

  write(eye: Vector3): void {
    this.#batch.begin();
    this.#flared(eye);
    for (const s of this.#sparks) this.#streaked(s, eye);
    this.#batch.end();
  }

  #flared(eye: Vector3): void {
    const seen = this.#flares.map((s) => {
      const [x, y, z] = s.at;
      const far = farFrom(eye, { x, y, z });
      return { s, far, share: (s.size / Math.max(1, far)) ** 2 };
    });
    const calm = Math.min(1, DAZZLE / seen.reduce((sum, { share }) => sum + share, 1e-9));
    for (const { s, far } of seen) {
      const nearer = Math.min(NEARER, s.ahead / Math.max(1, far));
      const [x, y, z] = s.at;
      const t = s.age / s.secs;
      this.#batch.put(
        [
          x + (eye.x - x) * nearer,
          y + (eye.y - y) * nearer,
          z + (eye.z - z) * nearer,
          s.size * (1 - nearer) * Math.sqrt(calm) * (1 - t * 0.3),
        ],
        [0, 0, 0, kept(far) * (1 - t ** 3)],
        [0, s.seed, t, 0],
        [0, 0, 0, 0],
      );
    }
  }

  #streaked(s: Flying, eye: Vector3): void {
    const t = s.age / s.secs;
    const far = farFrom(eye, s);
    const shown = kept(far);
    if (shown <= 0) return;
    const [r, g, b] = ramp(Math.min(1, t * 1.5 * (1.4 - s.heat * 0.6)));
    const thin = Math.max(s.size, far * FINE);
    const dim = Math.min(1, (s.size / thin) * 1.4) * (1 - t ** 4) * shown;
    this.#batch.put(
      [s.x, s.y, s.z, thin],
      [r, g, b, dim],
      [1, 0, t, s.soot * (1 - t)],
      [s.vx * s.trace, s.vy * s.trace, s.vz * s.trace, 0],
    );
  }

  clear(): void {
    this.#sparks.length = this.#flares.length = 0;
  }
}

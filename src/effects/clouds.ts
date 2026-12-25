import {
  cameraFar,
  cameraNear,
  cameraPosition,
  clamp,
  cross,
  dot,
  exp,
  float,
  floor,
  fract,
  linearDepth,
  max,
  min,
  mix,
  normalize,
  smoothstep,
  texture,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
  viewportLinearDepth,
} from "three/tsl";
import { Vector3 } from "three/webgpu";
import type { Mesh } from "three/webgpu";
import {
  air,
  billboard,
  f1,
  f2,
  f3,
  f4,
  grainTexture,
  lamps,
  type Batch,
  type F1,
  type F2,
  type F3,
  type F4,
  type V,
} from "#/render/index.ts";
import type { Dice } from "./dice.ts";
import type { Lamp } from "./lamps.ts";
import type { Sheets } from "./plume.ts";
import { FRAMES } from "./unroll.ts";

export interface Billow {
  at: V;
  way?: V;
  size: number;
  grow?: number;
  secs: number;
  tint: V;
  book: number;
  thick?: number;
  from?: number;
  to?: number;
  rush?: number;
  fire?: number;
  drag?: number;
  lift?: number;
  tilt?: number;
  stand?: number;
  delay?: number;
}

interface Puffed extends Required<Omit<Billow, "at" | "way">> {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  roll: number;
  turn: number;
  flip: number;
  seed: number;
  far: number;
}

const WIND: V = [2.1, 0, -1.3];
const PARTED = 0.72;
const NEAR = 10;
const CLEAR = 34;
const GLOWING = 1.3;
const FLICKER = 0.03;
const SODIUM = vec3(1, 0.66, 0.34);

type Layered = { depth(n: unknown): F4 };
const page = (sheet: unknown, at: F2, layer: F1): F4 =>
  (texture(sheet as never, at) as unknown as Layered).depth(layer);

const burning = (heat: F1): F3 =>
  f3(
    vec3(
      smoothstep(0.16, 0.95, heat).mul(3.1),
      smoothstep(0.34, 1.15, heat).mul(1.55),
      smoothstep(0.7, 1.7, heat).mul(0.75),
    ).add(vec3(2.4, 2.6, 2).mul(smoothstep(1.3, 2.6, heat))),
  );

export class Clouds {
  readonly mesh: Mesh;
  readonly #limit: number;
  readonly #batch: Batch;
  readonly #dice: Dice;
  readonly #subject = uniform(new Vector3());
  readonly #wide = uniform(0);
  readonly #list: Puffed[] = [];

  constructor(limit: number, sheets: Sheets, dice: Dice, order: number) {
    this.#limit = limit;
    this.#dice = dice;
    const {
      batch,
      rows: [A, B, C, D],
      axes: [right, up, back],
      corner: q,
      spin: [cr, sr],
    } = billboard(limit, order, 6);
    const [E, F] = [batch.row(4), batch.row(5)];
    const m = batch.material;
    const eye = f3(normalize(cameraPosition.sub(A.xyz)));
    const stand = D.z;
    const uprightX = f3(normalize(cross(vec3(0, 1, 0), eye)));
    const uprightY = f3(normalize(mix(up, vec3(0, 1, 0), stand.mul(0.6))));
    const freeX = f3(right.mul(cr).add(up.mul(sr)));
    const freeY = f3(up.mul(cr).sub(right.mul(sr)));
    const ax = f3(mix(freeX, uprightX, stand));
    const ay = f3(mix(freeY, uprightY, stand));
    const at = f3(
      A.xyz.add(
        ax
          .mul(q.x)
          .add(ay.mul(q.y.add(stand)))
          .mul(A.w),
      ),
    );
    m.positionNode = at;
    const local = (d: F3): F3 => f3(vec3(dot(d, ax).mul(D.y), dot(d, ay), dot(d, back)));
    const facing = (d: F3, name: string): readonly [F3, F3] => {
      const own = f3(varying(local(d), name));
      return [f3(max(own, 0).mul(max(own, 0))), f3(min(own, 0).mul(min(own, 0)))];
    };
    const [sunP, sunN] = facing(f3(air.sun), "vSun");
    const [skyP, skyN] = facing(f3(vec3(0, 1, 0)), "vSky");
    const [lampP, lampN] = facing(f3(F.xyz), "vLamp");
    const by = f4(
      varying(
        vec4(
          air.fade(at),
          dot(eye.negate(), f3(air.sun)),
          exp(max(at.y, 0).mul(-0.055)),
          A.w.mul(0.3).add(0.5),
        ),
        "vBy",
      ),
    );
    const [mist, through, low, deep] = [by.x, by.y, by.z, by.w];
    const st = f2(vec2(q.x.mul(D.y), q.y.negate()).mul(0.5).add(0.5));
    const grain = grainTexture();
    const seed = f2(vec2(E.w, E.w.mul(3.71)));
    const wisp = f4(texture(grain, st.mul(0.42).add(seed)));
    const curl = f4(texture(grain, st.mul(1.35).add(seed.mul(1.7)).add(wisp.xw.mul(0.05))));
    const bent = f2(st.add(wisp.xw.sub(0.5).mul(0.045)));
    const frame = clamp(C.x, 0, FRAMES - 1.001);
    const base = f1(C.w.add(0.5).floor().mul(FRAMES));
    const f0 = f1(floor(frame));
    const near = f1(fract(frame));
    const [l0, l1] = [f1(base.add(f0)), f1(base.add(min(f0.add(1), FRAMES - 1)))];
    const s = f4(mix(page(sheets[0], bent, l0), page(sheets[0], bent, l1), near));
    const t = f4(mix(page(sheets[1], bent, l0), page(sheets[1], bent, l1), near));
    const P = f3(vec3(s.x, s.y, t.z));
    const N = f3(vec3(t.x, t.y, s.z));
    const lit = (p: F3, n: F3): F1 => f1(dot(P, p).add(dot(N, n)));
    const speck = f1(curl.x.mul(0.6).add(curl.w.mul(0.4)).sub(0.5));
    const glow = f1(smoothstep(0.3, 1, through).mul(1.6).add(1));
    const shade = f3(
      f3(air.light)
        .mul(lit(sunP, sunN).mul(D.x).mul(glow))
        .add(f3(air.sky).mul(lit(skyP, skyN).mul(0.72).add(t.z.mul(0.28))))
        .add(f3(air.bounce).mul(lit(skyN, skyP)))
        .add(SODIUM.mul(lamps).mul(low).mul(lit(skyN, skyP).mul(0.6).add(0.4)).mul(0.5))
        .add(E.xyz.mul(lit(lampP, lampN))),
    );
    const soft = clamp(
      f1(viewportLinearDepth)
        .sub(f1(linearDepth()))
        .mul(f1(cameraFar).sub(f1(cameraNear)))
        .div(deep),
      0,
      1,
    );
    const clear = f1(float(1).sub(this.#through(f3(varying(at, "vAt"))).mul(PARTED)));
    const worn = D.w;
    const cover = f1(
      smoothstep(
        worn.mul(0.75),
        worn.mul(0.75).add(0.5),
        s.w.add(speck.mul(0.55).mul(smoothstep(0, 0.15, s.w))),
      )
        .mul(B.w)
        .mul(soft)
        .mul(clear),
    );
    const heat = f1(t.w.mul(t.w));
    const lumpy = f1(speck.mul(0.5).add(1));
    const body = f3(mix(f3(B.xyz).mul(shade).mul(lumpy), f3(air.haze), mist.mul(0.85)));
    m.outputNode = vec4(body.add(burning(f1(heat.mul(C.z)))).mul(cover), cover) as unknown as F4;
    this.#batch = batch;
    this.mesh = batch.mesh;
  }

  #through(world: F3): F1 {
    const to = f3(this.#subject.sub(cameraPosition));
    const span = f1(max(to.length(), 1));
    const ray = f3(to.div(span));
    const rel = f3(world.sub(cameraPosition));
    const along = f1(dot(rel, ray));
    const off = f1(rel.sub(ray.mul(along)).length());
    const wide = f1(this.#wide.mul(mix(float(0.4), float(1), clamp(along.div(span), 0, 1))));
    return f1(
      smoothstep(wide.mul(1.6).add(0.01), wide.mul(0.3), off).mul(
        smoothstep(span.add(wide.mul(0.4)), span.sub(wide.mul(0.5)), along),
      ),
    );
  }

  add(o: Billow): void {
    if (this.#list.length >= this.#limit) this.#list.shift();
    const dice = this.#dice;
    const [vx, vy, vz] = o.way ?? [0, 0, 0];
    const tilt = o.tilt ?? Math.PI;
    this.#list.push({
      x: o.at[0],
      y: o.at[1],
      z: o.at[2],
      vx,
      vy,
      vz,
      size: o.size,
      grow: o.grow ?? 0.35,
      secs: o.secs,
      tint: o.tint,
      book: o.book,
      thick: o.thick ?? 1,
      from: o.from ?? 0,
      to: o.to ?? FRAMES - 1,
      rush: o.rush ?? 1.6,
      fire: o.fire ?? 0,
      drag: o.drag ?? 2,
      lift: o.lift ?? 0,
      tilt,
      stand: o.stand ?? 0,
      delay: o.delay ?? 0,
      age: 0,
      roll: dice.roll(-1, 1) * tilt,
      turn: dice.roll(-0.12, 0.12),
      flip: dice.sign(),
      seed: dice.roll(),
      far: 0,
    });
  }

  step(secs: number): void {
    const list = this.#list;
    let kept = 0;
    for (const s of list) {
      if (s.delay > 0) s.delay -= secs;
      else {
        s.age += secs;
        if (s.age >= s.secs) continue;
        const keep = Math.exp(-s.drag * secs);
        s.vx = WIND[0] + (s.vx - WIND[0]) * keep;
        s.vy = s.vy * keep + s.lift * secs;
        s.vz = WIND[2] + (s.vz - WIND[2]) * keep;
        s.x += s.vx * secs;
        s.y += s.vy * secs;
        s.z += s.vz * secs;
        s.roll += s.turn * secs;
      }
      list[kept++] = s;
    }
    list.length = kept;
  }

  look(eye: Vector3, subject: Vector3 | null, wide: number): void {
    this.#wide.value = subject ? wide : 0;
    if (subject) this.#subject.value.copy(subject);
    for (const s of this.#list)
      s.far = (s.x - eye.x) ** 2 + (s.y - eye.y) ** 2 + (s.z - eye.z) ** 2;
    this.#list.sort((a, b) => b.far - a.far);
  }

  write(shone: readonly Lamp[]): void {
    const batch = this.#batch;
    batch.begin();
    for (const s of this.#list) {
      if (s.delay > 0) continue;
      const t = s.age / s.secs;
      const size = s.size * (1 + s.grow * (1 - Math.exp(-3 * t)));
      const near = Math.min(1, Math.max(0, (Math.sqrt(s.far) - NEAR - size * 0.55) / CLEAR));
      if (near <= 0) continue;
      let [r, g, b, wx, wy, wz] = [0, 0, 0, 0, 0, 0];
      for (const lamp of shone) {
        const [dx, dy, dz] = [lamp.x - s.x, lamp.y - s.y, lamp.z - s.z];
        const gap = dx * dx + dy * dy + dz * dz;
        const k = lamp.power / (gap + size * size * 0.5 + 9);
        r += lamp.tint[0] * k;
        g += lamp.tint[1] * k;
        b += lamp.tint[2] * k;
        const l = k / Math.sqrt(gap + 0.01);
        wx += dx * l;
        wy += dy * l;
        wz += dz * l;
      }
      const long = Math.hypot(wx, wy, wz) || 1;
      const calm = Math.min(1, GLOWING / Math.max(r, g, b, 1e-6));
      const fade = Math.min(1, s.age / 0.05) * Math.min(1, (1 - t) * 2.2);
      const frame = s.from + (s.to - s.from) * (1 - (1 - t) ** s.rush);
      batch.put(
        [s.x, s.y, s.z, size],
        [s.tint[0], s.tint[1], s.tint[2], s.thick * fade * near],
        [frame, s.roll, s.fire * (1 + 1.8 * Math.exp(-s.age / FLICKER)), s.book],
        [1, s.flip, s.stand, t],
        [r * calm, g * calm, b * calm, s.seed],
        [wx / long, wy / long, wz / long, 0],
      );
    }
    batch.end();
  }

  clear(): void {
    this.#list.length = 0;
  }
}

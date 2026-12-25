import {
  Fn,
  If,
  cameraFar,
  cameraNear,
  cameraPosition,
  cameraWorldMatrix,
  clamp,
  dot,
  exp,
  float,
  floor,
  fract,
  luminance,
  max,
  min,
  mix,
  mrt,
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
import { OneMinusSrcAlphaFactor, Vector3, ZeroFactor } from "three/webgpu";
import type { DirectionalLight, Mesh, Texture } from "three/webgpu";
import {
  air,
  billboard,
  f1,
  f2,
  f3,
  f4,
  lamps,
  power,
  type Batch,
  type F1,
  type F2,
  type F3,
  type F4,
  type V,
} from "#/render/index.ts";
import { BOOKS, FRAMES, poseAt, type Pose } from "#/smoke/index.ts";
import type { Dice } from "./dice.ts";
import type { Lamp } from "./lamps.ts";
import { NEAR } from "./near.ts";
import { BOOK, NAMES, type Sheets } from "./plume.ts";
import { shaded } from "./shaded.ts";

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
  delay?: number;
  hold?: number;
  mass?: Mass;
}

export interface Mass {
  heart: V;
  reach: number;
}

interface Puffed extends Required<Omit<Billow, "at" | "way" | "mass">> {
  mass: Mass | null;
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
  ember: number;
}

export interface Sight {
  eye: Vector3;
  lens: number;
}

export interface CloudLook {
  sheets: Sheets;
  skin: Texture;
  sun: DirectionalLight | null;
  taps: number;
}

const WIND: V = [2.1, 0, -1.3];
const PARTED = 0.94;
const BURNING = 0.075;
const BLAZING = 0.45;
const EMBERS = 34;
const DOUSED = 14;
const GLOWING = 0.85;
const FLICKER = 0.03;
const HEAT = 6.5;
const SPILL = 3;
const CLEAR = 0.004;
const DIMMEST = 0.3;
const SHADOWED = 0.42;
const SPROUT = 0.55;
const GUSH = 130;
const SODIUM = vec3(1, 0.66, 0.34);
const { tilt: LEAN, flat: FLAT } = BOOKS.gust.gaze;
const DEEP = 1.5;

type Layered = { depth(n: unknown): F4 & { level(n: number): F4 } };
const page = (sheet: unknown, at: F2, layer: F1): ReturnType<Layered["depth"]> =>
  (texture(sheet as never, at) as unknown as Layered).depth(layer);

const burning = (heat: F1): F3 =>
  f3(
    vec3(
      smoothstep(0.08, 0.85, heat).mul(3.2),
      smoothstep(0.14, 1.05, heat).mul(1.7),
      smoothstep(0.55, 1.6, heat).mul(0.72),
    ).add(vec3(2.4, 2.6, 2).mul(smoothstep(1.3, 2.6, heat))),
  );

const frameOf = ({ from, to, rush, age, secs }: Puffed): number =>
  Math.min(from + (to - from) * (1 - (1 - age / secs) ** rush), FRAMES - 1.001);

const softened = (tone: F3, share: number): F3 => f3(mix(tone, vec3(luminance(tone)), share));

export class Clouds {
  readonly mesh: Mesh;
  readonly #limit: number;
  readonly #batch: Batch;
  readonly #dice: Dice;
  readonly #subject = uniform(new Vector3());
  readonly #wide = uniform(0);
  readonly #list: Puffed[] = [];

  constructor(limit: number, look: CloudLook, dice: Dice, order: number) {
    this.#limit = limit;
    this.#dice = dice;
    const {
      batch,
      rows: [A, B, C, D],
      axes: [right, up, back],
      corner: q,
      spin: [cr, sr],
    } = billboard(limit, order, 7);
    const [E, F, G] = [batch.row(4), batch.row(5), batch.row(6)];
    const m = batch.material;
    m.blendSrcAlpha = ZeroFactor;
    m.blendDstAlpha = OneMinusSrcAlphaFactor;
    const low = D.z;
    const sky = vec3(0, 1, 0);
    const gaze = f3(cameraPosition.sub(A.xyz));
    const level = f3(normalize(vec3(gaze.x, 0, gaze.z)));
    const flank = vec3(level.z, 0, level.x.negate());
    const [lc, ls] = [Math.cos(LEAN), Math.sin(LEAN)];
    const ax = f3(mix(right.mul(cr).add(up.mul(sr)), flank, low));
    const ay = f3(mix(up.mul(cr).sub(right.mul(sr)), sky.mul(lc).sub(level.mul(ls)), low));
    const ab = f3(mix(back, sky.mul(ls).add(level.mul(lc)), low));
    const at = f3(
      A.xyz
        .add(mix(ay, sky, low).mul(A.w.mul(G.z)))
        .add(ax.mul(q.x.mul(A.w).mul(G.x)))
        .add(
          ay.mul(
            q.y
              .mul(A.w)
              .mul(G.x)
              .mul(mix(float(1), float(1 / FLAT), low)),
          ),
        ),
    );
    const ahead = f1(min(A.w.mul(0.95).div(max(gaze.length(), 1)), 0.8));
    m.positionNode = mix(at, cameraPosition, ahead);
    const [ly, lz] = [f3(mix(ay, sky, low)), f3(mix(ab, level, low))];
    const local = (d: F3, name: string): F3 =>
      f3(varying(vec3(dot(d, ax).mul(D.y), dot(d, ly), dot(d, lz)), name));
    const faced = (own: F3): readonly [F3, F3] => {
      const [p, n] = [f3(max(own, 0)), f3(min(own, 0))];
      return [f3(p.mul(p)), f3(n.mul(n))];
    };
    const toSun = local(f3(air.sun), "vSun");
    const [sunP, sunN] = faced(toSun);
    const [skyP, skyN] = faced(local(f3(sky), "vSky"));
    const [lampP, lampN] = faced(local(f3(F.xyz), "vLamp"));
    const place = f3(varying(at, "vAt"));
    const rise = f3(varying(ab.mul(A.w), "vRise"));
    const by = f4(
      varying(
        vec4(
          air.fade(at),
          exp(max(at.y, 0).mul(-0.055)),
          min(A.w.mul(0.16), 2.4).add(0.25),
          A.w.mul(0.05).add(1.7).min(5),
        ),
        "vBy",
      ),
    );
    const [mist, street, softness, tiles] = [by.x, by.y, by.z, by.w];
    const paged = (own: F2): F2 => f2(vec2(own.x.mul(D.y), own.y.negate()).mul(0.5).add(0.5));
    const sunk = f1(G.w.mul(mix(float(1), float(FLAT * lc), low)));
    const was = f2(vec2(q.x.mul(G.y), q.y.mul(G.y).add(sunk)));
    const age = f1(clamp(C.x.div(FRAMES - 1), 0, 1));
    const spread = f1(mix(float(2), float(1), age.sqrt()));
    const skin = f4(
      texture(
        look.skin,
        paged(f2(q.mul(G.x)))
          .sub(0.5)
          .mul(tiles)
          .mul(spread)
          .add(vec2(E.w, E.w.mul(3.71))),
      ),
    );
    const worn = D.w;
    const keen = f1(worn.mul(1.3).oneMinus().max(0.06));
    const slope = f2(skin.yz.sub(0.5).mul(keen));
    const [st0, st1] = [
      f2(paged(was).add(slope.mul(0.016))),
      f2(paged(f2(q)).add(slope.mul(0.016))),
    ];
    const inside = f1(max(was.x.abs(), was.y.abs()).lessThan(1).select(1, 0));
    const frame = clamp(C.x, 0, FRAMES - 1.001);
    const base = f1(C.w.add(0.5).floor().mul(FRAMES));
    const f0 = f1(floor(frame));
    const near = f1(fract(frame));
    const [l0, l1] = [f1(base.add(f0)), f1(base.add(min(f0.add(1), FRAMES - 1)))];
    const read = (sheet: Texture): F4 =>
      f4(mix(page(sheet, st0, l0).mul(inside), page(sheet, st1, l1), near).toVar());
    const [s, t] = [read(look.sheets[0]), read(look.sheets[1])];
    const P = f3(vec3(s.x, s.y, t.z));
    const N = f3(vec3(t.x, t.y, s.z));
    const lit = (p: F3, n: F3): F1 => f1(dot(P, p).add(dot(N, n)));
    const hot = f1(C.w.sub(BOOK.blast).abs().lessThan(0.5).select(1, 0));
    const deep = f1(mix(t.w.sub(0.5).mul(DEEP), s.w.mul(0.3), hot));
    const world = f3(place.add(rise.mul(deep)).toVar());
    const sight = f3(world.sub(cameraPosition));
    const depth = f1(dot(sight, f3(cameraWorldMatrix.mul(vec4(0, 0, -1, 0)).xyz)));
    const [zn, zf] = [f1(cameraNear), f1(cameraFar)];
    const wall = f1(f1(viewportLinearDepth).mul(zf.sub(zn)).add(zn));
    const soft = clamp(wall.sub(depth).div(softness), 0, 1);
    const rough = f1(skin.x.sub(0.5).mul(keen));
    const eaten = f1(s.w.add(rough.mul(0.42).mul(smoothstep(0, 0.3, s.w))));
    const cover = f1(
      smoothstep(worn.mul(0.62), worn.mul(0.62).add(0.55), eaten)
        .mul(B.w)
        .mul(soft)
        .mul(float(1).sub(this.#through(sight).mul(PARTED)))
        .mul(smoothstep(...NEAR, sight.length()))
        .toVar(),
    );
    const rough3 = f1(dot(slope, vec2(toSun.x, toSun.y.negate())).mul(-1.5));
    const facing = f1(clamp(lit(sunP, sunN).mul(rough3.add(1)), 0, 1.15));
    const shine = f1(
      facing
        .mul(clamp(D.x.add(dot(world.sub(A.xyz), f3(air.sun)).mul(F.w)), DIMMEST, 1.12))
        .mul(shaded(look.sun, world, look.taps))
        .toVar(),
    );
    const thin = f1(clamp(float(1).sub(s.w.mul(B.w)), 0, 1));
    const toward = f1(max(dot(normalize(sight), f3(air.sun)), 0));
    const halo = f1(power(toward, 5).mul(thin).mul(1.6));
    const open = f1(dot(P.add(N), vec3(1 / 6)));
    const crease = f1(rough.mul(0.42).add(1));
    const cool = f3(mix(f3(air.sky), f3(air.high).mul(2.2), 0.45));
    const shade = f3(
      softened(f3(air.light), 0.28)
        .mul(shine.mul(float(1.4).add(halo)))
        .add(cool.mul(lit(skyP, skyN).mul(0.55).add(open.mul(0.55))).mul(crease))
        .add(f3(air.bounce).mul(lit(skyN, skyP)).mul(crease))
        .add(SODIUM.mul(lamps).mul(street).mul(lit(skyN, skyP).mul(0.6).add(open)).mul(0.42))
        .add(E.xyz.mul(lit(lampP, lampN))),
    );
    const spill = f1(
      Fn(() => {
        const seen = float(0).toVar();
        If(C.z.greaterThan(0.001), () => {
          seen.assign(page(look.sheets[1], st1, l1).level(SPILL).w);
        });
        return seen;
      })(),
    );
    const heat = f1(
      t.w.mul(t.w).mul(0.8).add(spill.mul(spill).mul(0.5)).mul(hot).mul(skin.x.mul(0.5).add(0.78)),
    );
    const body = f3(mix(f3(B.xyz).mul(shade), f3(air.haze), mist.mul(0.85)));
    m.maskNode = s.w.greaterThan(CLEAR);
    m.outputNode = vec4(body.add(burning(f1(heat.mul(C.z)))).mul(cover), cover) as unknown as F4;
    m.mrtNode = mrt({ normal: vec4(vec3(0.5, 0.5, 1).mul(cover), cover) });
    this.#batch = batch;
    this.mesh = batch.mesh;
  }

  #through(sight: F3): F1 {
    const way = f3(this.#subject.sub(cameraPosition));
    const share = f1(clamp(dot(sight, way).div(max(dot(way, way), 1)), 0, 1.2));
    const off = f1(sight.sub(way.mul(share)).length().div(max(this.#wide, 0.01)));
    return f1(smoothstep(1.45, 0.7, off).mul(smoothstep(1.1, 0.94, share)));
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
      grow: o.grow ?? 0.2,
      secs: o.secs,
      tint: o.tint,
      book: o.book,
      thick: o.thick ?? 1,
      from: o.from ?? 0,
      to: o.to ?? FRAMES - 1,
      rush: o.rush ?? 2,
      fire: o.fire ?? 0,
      drag: o.drag ?? 2,
      lift: o.lift ?? 0,
      tilt,
      delay: o.delay ?? 0,
      hold: o.hold ?? 0.24,
      mass: o.mass ?? null,
      age: 0,
      roll: dice.roll(-1, 1) * tilt,
      turn: dice.roll(-0.1, 0.1),
      flip: dice.sign(),
      seed: dice.roll(),
      far: 0,
      ember: 1,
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

  look({ eye, lens }: Sight, subject: Vector3 | null, wide: number, secs: number): void {
    this.#wide.value = subject ? wide : 0;
    if (subject) this.#subject.value.copy(subject);
    for (const s of this.#list)
      s.far = (s.x - eye.x) ** 2 + (s.y - eye.y) ** 2 + (s.z - eye.z) ** 2;
    this.#douse(lens, secs);
    this.#list.sort((a, b) => b.far - a.far);
  }

  #douse(lens: number, secs: number): void {
    const blazing = this.#list.filter((s) => s.fire > 0 && s.delay <= 0 && frameOf(s) < EMBERS);
    blazing.sort((a, b) => a.age - b.age);
    let used = 0;
    for (const s of blazing) {
      const wide =
        ((s.size * BLAZING) ** 2 / Math.max(s.far, 1)) * lens * (1 - frameOf(s) / EMBERS);
      const share = Math.min(1, Math.max(0, BURNING - used) / Math.max(wide, 1e-6));
      s.ember =
        s.age <= secs ? share : s.ember + (share - s.ember) * (1 - Math.exp(-DOUSED * secs));
      used += wide * share;
    }
  }

  #sunward({ x, y, z }: Puffed, [hx, hy, hz]: V): number {
    const sun = air.sun.value;
    return (x - hx) * sun.x + (y - hy) * sun.y + (z - hz) * sun.z;
  }

  write(shone: readonly Lamp[]): void {
    const batch = this.#batch;
    batch.begin();
    for (const s of this.#list) {
      if (s.delay > 0) continue;
      const t = s.age / s.secs;
      const sprout = SPROUT * Math.exp((-s.age * GUSH) / s.size);
      const size = s.size * (1 - sprout + s.grow * (1 - Math.exp(-3 * t)));
      if (Math.sqrt(s.far) + size < NEAR[0]) continue;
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
      const swell = Math.min(1, s.age / (s.fire > 0 ? 0.016 : 0.05));
      const fade = (swell * Math.sqrt(1 - t)) / (1 + (t / s.hold) ** 2.2);
      const frame = frameOf(s);
      const [was, next] = [Math.floor(frame), Math.min(FRAMES - 1, Math.floor(frame) + 1)].map(
        (each) => poseAt(NAMES[s.book]!, each),
      ) as [Pose, Pose];
      const slant = s.mass ? SHADOWED / s.mass.reach : 0;
      const lit = s.mass ? 1 - SHADOWED + this.#sunward(s, s.mass.heart) * slant : 1;
      batch.put(
        [s.x, s.y, s.z, size],
        [s.tint[0], s.tint[1], s.tint[2], s.thick * fade],
        [frame, s.roll, s.fire * s.ember * HEAT * (1 + 1.8 * Math.exp(-s.age / FLICKER)), s.book],
        [lit, s.flip, s.book === BOOK.gust ? 1 : 0, t],
        [r * calm, g * calm, b * calm, s.seed],
        [wx / long, wy / long, wz / long, slant],
        [next.scope, next.scope / was.scope, next.raised, (next.raised - was.raised) / was.scope],
      );
    }
    batch.end();
  }

  clear(): void {
    this.#list.length = 0;
  }
}

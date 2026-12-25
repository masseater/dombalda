import { Group, Mesh, PlaneGeometry } from "three/webgpu";
import type { DataTexture, MeshBasicNodeMaterial } from "three/webgpu";
import {
  float,
  Fn,
  normalLocal,
  normalWorld,
  positionGeometry,
  sin,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
} from "three/tsl";
import { clamp, ease, mix, TAU } from "#/math.ts";
import { CAMPS, coated, f1, f3, lit, mixPaint, paintOf, pictured, seen } from "#/gloss/index.ts";
import {
  block,
  joined,
  kneaded,
  placed,
  shapeOf,
  skin,
  tube,
  painted,
  plain,
  CLOTH,
} from "#/mold/index.ts";
import type { Cast, Coat } from "#/mold/index.ts";
import { AKA, SHIRO } from "#/rules/index.ts";
import type { PostKind, PostState, Side } from "#/rules/index.ts";
import { Flesh, fleshed, Tone } from "./flesh.ts";

function bagCast(): Cast {
  const fold = (a: number, v: number) => Math.sin(a * 11 + Math.sin(a * 3) * 1.4) * 0.16 * v ** 2;
  const body = skin({
    across: 66,
    along: 26,
    loop: true,
    shape: (u, v) => {
      const a = -u * TAU;
      const y = mix(-1.4, 2.7, v);
      const belly = Math.sin(Math.min(1, v * 1.05) * Math.PI) ** 0.62 * 2.15;
      const neck = 0.46 + Math.max(0, 0.2 - v) * 2;
      const r = Math.max(neck, belly) + fold(a, clamp((v - 0.35) * 1.6, 0, 1));
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    },
    coat: (u, v) => {
      const blister = Math.sin(u * 83 + v * 37) * Math.sin(u * 51 - v * 59);
      const paint = mixPaint(
        mixPaint(paintOf(0xe0a448), paintOf(0xb87425), clamp(v * 0.6 + blister * 0.3, 0, 1)),
        paintOf(0xf2cb7d),
        clamp((blister - 0.6) * 3, 0, 1),
      );
      return painted(paint, 0.8);
    },
  });
  const frill = skin({
    across: 66,
    along: 8,
    loop: true,
    shape: (u, v) => {
      const a = -u * TAU;
      const r = 0.44 + v ** 0.8 * 1.0 + Math.sin(a * 9 + 1) * 0.24 * v;
      return [
        Math.cos(a) * r,
        2.7 + v * 0.78 - v * v * 0.24 + Math.cos(a * 9) * 0.12 * v,
        Math.sin(a) * r,
      ];
    },
    coat: (_, v) => {
      const paint = mixPaint(paintOf(0xc78733), paintOf(0xf0c579), v);
      return painted(paint, 0.7);
    },
  });
  const knot = tube(
    (v) => [Math.cos(v * TAU * 2.2) * 0.54, 2.6 + v * 0.26, Math.sin(v * TAU * 2.2) * 0.54],
    () => 0.12,
    () => plain(0xf6ead0, 0.9),
    8,
    40,
  );
  const sash = skin({
    across: 60,
    along: 5,
    loop: true,
    shape: (u, v) => {
      const a = -u * TAU;
      const y = 0.55 + (v - 0.5) * 0.85;
      const s = (y + 1.4) / 4.1;
      const r = Math.sin(Math.min(1, s * 1.05) * Math.PI) ** 0.62 * 2.15 + 0.1;
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    },
    coat: () => CLOTH,
  });
  return joined([body, frill, knot, sash]);
}

function crease(x: number, y: number, z: number): number {
  return (
    Math.abs(Math.sin(x * 3.1 + y * 5.3 + z * 1.7)) * 0.07 +
    Math.abs(Math.sin(x * 7.7 - y * 3.1 + z * 6.1)) * 0.05 +
    Math.abs(Math.sin(z * 9.3 + y * 8.1)) * 0.03
  );
}

const wrinkled = (cast: Cast, share: number) =>
  kneaded(cast, ([x, y, z]) => {
    const size = 1 - crease(x, y, z) * share;
    return [x * size, y * size, z * size];
  });

function wrapCast(): Cast {
  const foil = plain(0xb9b7ac, 2.1);
  const body = wrinkled(
    block([2.05, 1.9, 2.05], 0.16, () => foil),
    1,
  );
  const ears = [0, 1, 2, 3].map((at) =>
    placed(
      skin({
        across: 10,
        along: 8,
        shape: (u, v) => {
          const wide = (1 - v) * 1.5;
          return [
            1.75 - v * 1.15,
            1.95 + v * 0.5 + Math.sin(u * 9 + at) * 0.07,
            (u - 0.5) * wide * 2 + Math.sin(v * 7) * 0.05,
          ];
        },
        coat: () => foil,
      }),
      { turn: [0, (at * Math.PI) / 2, 0] },
    ),
  );
  const label = skin({
    across: 72,
    along: 4,
    loop: true,
    shape: (u, v) => {
      const a = -u * TAU;
      const power = (value: number) => Math.sign(value) * Math.abs(value) ** 0.16;
      return [power(Math.cos(a)) * 2.13, (v - 0.5) * 1.7 + 0.2, power(Math.sin(a)) * 2.13];
    },
    coat: () => CLOTH,
  });
  return joined([body, ...ears, label]);
}

function cubeCast(): Cast {
  const coat = (): Coat => plain(0x9a4a1e, 1.3);
  const body = wrinkled(block([1.9, 1.85, 1.9], 0.22, coat), 0.4);
  const petals = [0, 1, 2, 3].map((at) =>
    placed(
      skin({
        across: 14,
        along: 12,
        shape: (u, v) => [
          2 + v * 2.1 + Math.sin(u * 13 + at) * 0.06,
          0.5 - v * 0.65 + Math.sin(v * 9 + u * 7) * 0.09,
          (u - 0.5) * (4.1 - v * 1.2) + Math.sin(v * 11) * 0.06,
        ],
        coat: () => plain(0xb9b7ac, 2.1),
      }),
      { turn: [0, (at * Math.PI) / 2, 0] },
    ),
  );
  return joined([body, ...petals]);
}

function narutoCast(): Cast {
  const round = (v: number) => clamp((v - 0.3) / 0.7, 0, 1);
  return joined([
    skin({
      across: 144,
      along: 60,
      loop: true,
      shape: (u, v) => {
        const a = -u * TAU;
        const r = 2.5 * (1 - round(v)) * (1 + Math.cos(a * 14) * 0.07);
        const wall = clamp((0.3 - v) / 0.3, 0, 1);
        return [Math.cos(a) * r, 1.1 - wall * 2.6, Math.sin(a) * r];
      },
      coat: (u, v) => {
        const r = 1 - round(v);
        const curl = Math.sin(u * TAU + r * 15) > 0.42 && r > 0.06 && r < 0.82 ? 1 : 0;
        const paint = mixPaint(paintOf(0xfdf7ea), paintOf(0xe8567d), curl);
        return painted(paint, 1.1);
      },
    }),
    skin({
      across: 72,
      along: 3,
      loop: true,
      shape: (u, v) => {
        const a = -u * TAU;
        return [Math.cos(a) * 2.76, 0.12 + v * 0.6, Math.sin(a) * 2.76];
      },
      coat: () => CLOTH,
    }),
  ]);
}

function signOf(side: Side): DataTexture {
  return pictured(160, 256, (pen) => {
    pen.fillStyle = side === 0 ? "#cf2016" : "#fbf5e6";
    pen.fillRect(0, 0, 160, 256);
    pen.fillStyle = side === 0 ? "#fbf5e6" : "#1c1f1a";
    pen.font = '112px "Dela Gothic One"';
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillText(side === 0 ? "紅" : "白", 80, 128);
    pen.strokeStyle = side === 0 ? "#8f140d" : "#1c1f1a";
    pen.lineWidth = 6;
    pen.strokeRect(8, 8, 144, 240);
  });
}

const breeze = uniform(0);
const FLAG = { wide: 1.75, high: 2.55, at: 7.9, pole: 9.3 } as const;

function cloth(side: Side): MeshBasicNodeMaterial {
  const wave = f1(positionGeometry.x.mul(1.5).sub(breeze.mul(4)));
  const material = seen(
    lit({
      tint: f3(texture(signOf(side), vec2(uv().x, uv().y.oneMinus())).rgb),
      normal: f3(normalWorld.add(normalLocal.mul(sin(wave).mul(0.2))).normalize()),
      shine: f1(float(0.25)),
      blur: f1(float(2)),
    }),
  );
  material.positionNode = Fn(() => {
    const loose = positionGeometry.x.div(FLAG.wide);
    return positionGeometry.add(vec3(0, 0, sin(wave).mul(0.2).mul(loose)));
  })();
  return material;
}

const pole = (): Cast =>
  tube(
    (v) => [0, mix(-1, FLAG.pole, v), 0],
    () => 0.12,
    () => plain(0xdcb878, 0.6),
    8,
    3,
  );

function banner(sheet: PlaneGeometry, material: MeshBasicNodeMaterial): Group {
  const flag = new Mesh(sheet, material);
  flag.position.y = FLAG.at;
  const group = new Group();
  group.add(flag, new Mesh(shapeOf("post/pole", pole), coated()));
  return group;
}

const PLINTH: Record<PostKind, { x: number; y: number }> = {
  bag: { x: 0, y: -1 },
  core: { x: 0.4, y: 0 },
  naruto: { x: 0, y: -2.9 },
};
const LOWER = 0.3;
const RAISE = 0.42;
const SPUN = 1.2;
const DROWN = 1.5;

interface Course {
  hp: number;
  hurt: number;
  side: Side;
  flown: number;
  gone: number;
}

type Spot = Pick<PostState, "post" | "side" | "x" | "z">;

interface Stand {
  root: Group;
  body: Group;
  flags: readonly Group[];
  wrap: Group | undefined;
  flesh: Flesh;
  course: Course | undefined;
}

const CASTS: Record<PostKind, () => Cast> = {
  bag: bagCast,
  core: cubeCast,
  naruto: narutoCast,
};

const stepped = (secs: number) => Math.floor(secs * 14) / 14;

function raised(share: number): number {
  const back = share - 1;
  return share <= 0 ? 0 : share >= 1 ? 1 : 1 + 2.9 * back ** 3 + 1.9 * back ** 2;
}

export class Posts {
  readonly root = new Group();
  readonly #stands = new Map<string, Stand>();
  readonly #turn: () => number;
  readonly #sheet = new PlaneGeometry(FLAG.wide, FLAG.high, 12, 2).translate(FLAG.wide / 2, 0, 0);
  readonly #cloths = [cloth(AKA), cloth(SHIRO)] as const;

  constructor(turn: () => number) {
    this.#turn = turn;
  }

  renew(): void {
    for (const stand of this.#stands.values()) {
      stand.root.visible = false;
      stand.course = undefined;
    }
  }

  *furnish(spots: readonly Spot[]): Generator<void> {
    for (const spot of spots) {
      this.#standOf(spot);
      yield;
    }
  }

  #standOf(post: Spot): Stand {
    const key = `${post.post}/${post.x}/${post.z}`;
    const kept = this.#stands.get(key);
    if (kept) return kept;
    const root = new Group();
    const body = new Group();
    const flesh = new Flesh(new Tone(post.side));
    body.add(fleshed(shapeOf(`post/${post.post}`, CASTS[post.post]), flesh));
    let wrap: Group | undefined;
    if (post.post === "core") {
      wrap = new Group();
      wrap.add(fleshed(shapeOf("post/wrap", wrapCast), flesh));
      wrap.scale.setScalar(1.02);
      body.add(wrap);
      body.rotation.set(0.1, 0.5, -0.12);
    }
    const flags = this.#cloths.map((material) => banner(this.#sheet, material));
    root.add(body, ...flags);
    root.position.set(post.x, 0, post.z);
    root.visible = false;
    this.root.add(root);
    const stand: Stand = { root, body, flags, wrap, flesh, course: undefined };
    this.#stands.set(key, stand);
    return stand;
  }

  #courseOf(stand: Stand, { hp, side }: PostState, secs: number): Course {
    const course = (stand.course ??= { hp, side, hurt: 0, flown: SPUN, gone: hp > 0 ? 0 : DROWN });
    if (hp < course.hp) course.hurt = 1;
    if (side !== course.side) course.flown = 0;
    course.hp = hp;
    course.side = side;
    course.flown = Math.min(SPUN, course.flown + secs);
    course.gone = hp > 0 ? 0 : Math.min(DROWN, course.gone + secs);
    course.hurt = Math.max(0, course.hurt - secs * 7);
    return course;
  }

  #fly(flags: readonly Group[], post: PostState, { flown, gone }: Course): void {
    const { x, y } = PLINTH[post.post];
    const rise = raised((flown - LOWER) / RAISE);
    const low = ease(flown / LOWER);
    const fall = ease(gone / 0.7);
    flags.forEach((flag, side) => {
      const own = side === post.side;
      flag.visible = own ? rise > 0 : low < 1;
      flag.position.set(x, y - (own ? 1 - rise : low) * 6.4 - (gone / DROWN) ** 2 * 5, 0);
      flag.rotation.set(fall * 1.25, -this.#turn(), fall * 0.3);
    });
  }

  draw(posts: readonly PostState[], clock: number, secs: number): void {
    breeze.value = clock;
    for (const post of posts) {
      const stand = this.#standOf(post);
      const { root, body, flesh, flags, wrap } = stand;
      const course = this.#courseOf(stand, post, secs);
      const { hurt, flown, gone } = course;
      root.visible = gone < DROWN;
      if (!root.visible) continue;
      this.#fly(flags, post, course);
      body.visible = gone === 0;
      flesh.tone.set(0, 0, hurt * 0.4);
      flesh.tone.band.setRGB(...CAMPS[post.side]);
      const shake = Math.sin(clock * 60) * hurt * 0.05;
      const slack = mix(post.post === "core" ? 0.45 : 0.72, 1, post.hp / post.hpMax);
      const wide = 1.06 - slack * 0.06;
      body.scale.set(wide + shake, slack - shake, wide + shake);
      if (wrap) wrap.visible = post.shut;
      if (post.post !== "naruto") continue;
      const spin = 1 - (1 - stepped(flown) / SPUN) ** 3;
      body.rotation.y = spin * TAU * 1.5;
      body.position.y = Math.sin(clamp(flown / 0.5, 0, 1) * Math.PI) * 1.3;
    }
  }
}

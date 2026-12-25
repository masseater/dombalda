import {
  cameraPosition,
  dot,
  float,
  mix as blend,
  normalize,
  normalWorld,
  positionGeometry,
  positionWorld,
  pow,
  reflect,
  smoothstep,
  texture,
  vec2,
  vec3,
} from "three/tsl";
import { FrontSide, InstancedMesh, SphereGeometry } from "three/webgpu";
import { Stance } from "#/flock/index.ts";
import { f1, f3, grainMap, overhead, ROOM, seen } from "#/gloss/index.ts";
import { kitOf } from "#/heroes/index.ts";
import { clamp, mix, TAU } from "#/math.ts";
import { graded, joined, lathe, placed, plain, skin, strand } from "#/mold/index.ts";
import type { Cast, Point } from "#/mold/index.ts";
import { MARK } from "#/rules/index.ts";
import type { HeroState } from "#/rules/index.ts";
import { held } from "./prop.ts";
import type { Play, Prop } from "./prop.ts";
import type { Workshop } from "./repertoire.ts";
import { around, flake } from "./sculpts.ts";

function swirl(): Cast {
  return skin({
    across: 56,
    along: 18,
    loop: true,
    shape: (u, v) => {
      const a = -u * TAU;
      const r =
        0.52 * Math.min(1, (1 - Math.abs(v - 0.5) * 2) * 2.4) * (1 + Math.cos(a * 12) * 0.07);
      return [Math.cos(a) * r, (v < 0.5 ? -1 : 1) * 0.09 * Math.min(1, 4 - r * 6), Math.sin(a) * r];
    },
    coat: (u, v) => {
      const r = 1 - Math.abs(v - 0.5) * 2;
      return plain(Math.sin(u * TAU + r * 13) > 0.35 && r < 0.42 ? 0xe8567d : 0xfdf7ea, 1.3);
    },
  });
}

function dizzy(): Cast {
  return around(3, (at, turn) =>
    placed(swirl(), {
      at: [Math.cos(turn) * 1.12, (at % 2) * 0.12, Math.sin(turn) * 1.12],
      turn: [0.5, at, 0.24],
    }),
  );
}

function kelp(): Cast {
  const band = (points: readonly Point[], along: number) =>
    strand(
      points,
      (v, angle) => 0.24 * Math.abs(Math.cos(angle)) ** 0.5 + 0.05 + Math.sin(v * 40) * 0.012,
      (_, v) => graded(0x1d2a14, 0x4c5a2a, Math.sin(v * 30) * 0.5 + 0.3, 1.5),
      8,
      along,
    );
  const loop = Array.from({ length: 9 }, (_, at): Point => {
    const turn = (at / 8) * TAU;
    return [Math.cos(turn) * 1.42, 0.3 + Math.sin(turn * 2) * 0.1, Math.sin(turn) * 1.42];
  });
  return joined([
    band(loop, 48),
    band(
      [
        [1.4, 0.36, -0.1],
        [1.9, 0.74, -0.7],
        [1.96, 0.5, -1.1],
      ],
      14,
    ),
    band(
      [
        [1.4, 0.36, 0.1],
        [1.92, 0.7, 0.66],
        [2, 0.42, 1.08],
      ],
      14,
    ),
    band(
      [
        [1.36, 0.1, -0.34],
        [1.66, 0.5, 0],
        [1.36, 0.62, 0.34],
      ],
      12,
    ),
  ]);
}

function chilies(phase: number): Cast {
  return around(6, (at, turn) => {
    const a = turn + phase * 0.35;
    const tall = 0.86 + ((at + phase * 3) % 3) * 0.3;
    const [c, s] = [Math.cos(a) * 1.25, Math.sin(a) * 1.25];
    return joined([
      strand(
        [
          [c, 0.05, s],
          [c * 1.08, tall * 0.5, s * 1.08],
          [c * 0.94, tall, s * 0.94],
          [c * 0.84, tall * 1.24, s * 0.84],
        ],
        (v) => 0.2 * (1 - v) ** 0.6 * Math.min(1, v * 7 + 0.4),
        (_, v) => graded(0xc4160e, 0xf2551c, v, 2),
        8,
        12,
      ),
      placed(
        lathe(
          [
            [0.17, 0],
            [0.13, 0.12],
            [0.03, 0.2],
          ],
          () => plain(0x4f7a2a, 1),
          8,
          2,
        ),
        { at: [c, -0.08, s] },
      ),
    ]);
  });
}

function starch(): Cast {
  return joined([
    around(7, (at, turn) => {
      const far = 1.75 + (at % 3) * 0.3;
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      return strand(
        [
          [c * 0.8, 0.85, s * 0.8],
          [c * mix(0.8, far, 0.5), 0.26, s * mix(0.8, far, 0.5)],
          [c * far, 0, s * far],
        ],
        (v) => 0.17 - 0.11 * Math.sin(v * Math.PI),
        () => graded(0xc7782a, 0xf0bd6a, (at % 3) / 2, 2.3),
        8,
        10,
      );
    }),
  ]);
}

function gusts(): Cast {
  return joined(
    [0, 1, 2, 3].map((at) =>
      placed(flake(at), {
        at: [-1.7 - (at % 2) * 0.7, 0.8 + (at % 3) * 0.7, (at - 1.5) * 0.62],
        size: [1.5, 1, 0.8],
        turn: [0.3 * (at - 1.5), 0, 0],
      }),
    ),
  );
}

function wrap(): InstancedMesh {
  const grain = grainMap();
  const at = positionGeometry.mul(1.7);
  const crease = texture(grain, vec2(at.x.add(at.z.mul(0.6)), at.y.add(at.z.mul(0.3))).mul(0.42));
  const fine = texture(grain, vec2(at.x.sub(at.y.mul(0.4)), at.z.add(at.y)).mul(0.9));
  const off = vec3(crease.r.sub(0.5), crease.g.sub(0.5), fine.r.sub(0.5)).mul(1.5);
  const normal = f3(normalize(normalWorld.add(off)));
  const eye = f3(normalize(cameraPosition.sub(positionWorld)));
  const gleam = overhead(f3(positionWorld), f3(reflect(eye.negate(), normal)), f1(float(0.8)));
  const rim = pow(float(1).sub(dot(f3(normalWorld), eye).abs()), 3);
  const fold = smoothstep(0.035, 0, crease.b.sub(0.5).abs()).mul(0.22);
  const material = seen(f3(blend(ROOM.ceiling.mul(2.4), ROOM.tube, gleam.max(fold))), FrontSide);
  material.opacityNode = gleam.mul(0.85).add(rim.mul(0.5)).add(fold).add(0.05).clamp(0, 0.92);
  material.transparent = true;
  material.depthWrite = false;
  const mesh = new InstancedMesh(new SphereGeometry(1, 28, 18), material, 6);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.renderOrder = 4;
  return mesh;
}

export class Ailments {
  readonly wraps = wrap();
  readonly #props: Record<"dizzy" | "kelp" | "chili" | "starch" | "gusts", Prop>;
  readonly #wrapped = new Map<number, number>();
  readonly #stance = new Stance();

  constructor({ prop }: Workshop) {
    this.#props = {
      dizzy: prop(6, 1, [() => dizzy()]),
      kelp: prop(6, 1, [() => kelp()]),
      chili: prop(6, 7, [() => chilies(0), () => chilies(1)]),
      starch: prop(6, 1, [() => starch()]),
      gusts: prop(6, 1, [() => gusts()]),
    };
  }

  renew(): void {
    this.#wrapped.clear();
  }

  begin(): void {
    this.wraps.count = 0;
  }

  show(hero: HeroState, play: Play): void {
    const { marks } = hero;
    const high = kitOf(hero.hero).body.high;
    const on = (mark: number) => (marks & mark) !== 0;
    const lying = { size: 1, age: 0 };
    if (on(MARK.stun))
      this.#props.dizzy.put(play, {
        ...lying,
        y: hero.lift + high + 0.2,
        turn: held(play.age) * 5,
      });
    if (on(MARK.root)) this.#props.kelp.put(play, lying);
    else if (on(MARK.slow) && !on(MARK.stun)) this.#props.starch.put(play, lying);
    if (on(MARK.burn)) this.#props.chili.put(play, { size: 1, loop: true });
    if (on(MARK.haste))
      this.#props.gusts.put(play, { ...lying, y: (Math.floor(play.age * 12) % 2) * 0.16 });
    if (hero.guard > 0) this.#guard(hero, play, high);
    else this.#wrapped.delete(hero.id);
  }

  #guard(hero: HeroState, play: Play, high: number): void {
    const since = play.age - (this.#wrapped.get(hero.id) ?? play.age);
    if (since <= 0) this.#wrapped.set(hero.id, play.age);
    const loose = 1 + 0.4 * clamp(1 - held(Math.max(0, since), 14) * 6, 0, 1);
    this.#stance
      .at(hero.x, hero.lift + high * 0.46, hero.z)
      .turn(hero.id * 1.3 + held(play.age, 5) * 0.5)
      .size(1.95 * loose, (high * 0.5 + 0.75) * loose, 1.95 * loose);
    this.wraps.setMatrixAt(this.wraps.count, this.#stance.matrix);
    this.wraps.count += 1;
    this.wraps.instanceMatrix.needsUpdate = true;
  }
}

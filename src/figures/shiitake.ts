import { Group } from "three/webgpu";
import { clamp, mix, TAU } from "#/math.ts";
import { mixPaint, paintOf } from "#/gloss/index.ts";
import { joined, kneaded, lathe, mottle, tube } from "#/mold/index.ts";
import type { Cast, Point } from "#/mold/index.ts";
import type { Side } from "#/rules/index.ts";
import { Figure } from "./figure.ts";
import type { Limb, Moment, Moves, Posed } from "./figure.ts";
import { headband } from "./headband.ts";

type Joint = "nod" | "sway" | "brim" | "bend";

const NECK = 1.55;
const RAYS = 3;
const SKIN = paintOf(0x7c4d2c);
const RIM = paintOf(0xb98a5a);
const GLAZED = paintOf(0x4b2411);
const TAN = paintOf(0x8a5128);
const FLESH = paintOf(0xfbf2dc);
const SOAKED = paintOf(0xeccf96);

function cutAt(x: number, z: number): number {
  const far = Math.hypot(x, z);
  if (far > 1.42) return 0;
  let near = 9;
  for (let at = 0; at < RAYS; at++) {
    const turn = (at / RAYS) * Math.PI;
    near = Math.min(near, Math.abs(x * Math.sin(turn) - z * Math.cos(turn)));
  }
  const wide = 0.2 * (1 - (far / 1.46) ** 2) + 0.02;
  return clamp(1 - near / wide, 0, 1);
}

export function cap(): Cast {
  const whole = lathe(
    [
      [0.3, 0.02],
      [0.9, 0.12],
      [1.5, -0.08],
      [1.82, -0.22],
      [1.98, 0.02],
      [1.86, 0.36],
      [1.42, 0.74],
      [0.76, 0.98],
      [0, 1.04],
    ],
    (u, v, [x, y, z]) => {
      if (v < 0.4) {
        const gill = Math.sin(u * TAU * 44) > 0 ? 1 : 0;
        return {
          raw: mixPaint(paintOf(0xf3e6c8), paintOf(0xc9ab7a), gill * 0.7),
          done: mixPaint(paintOf(0xe4c48c), paintOf(0x9c6f3c), gill * 0.7),
          shine: 0.7,
        };
      }
      const cut = clamp(cutAt(x, z) * 3, 0, 1);
      const rim = clamp((0.36 - y) * 2.2, 0, 1);
      const crack = mottle(x * 3.4, y * 3, z * 3.4) > 0.66 ? 0.34 : 0;
      return {
        raw: mixPaint(mixPaint(SKIN, RIM, Math.max(rim * 0.8, crack)), FLESH, cut),
        done: mixPaint(mixPaint(GLAZED, TAN, Math.max(rim * 0.7, crack)), SOAKED, cut),
        shine: mix(1.6, 0.8, cut),
      };
    },
    96,
    5,
    (angle) => 1 + Math.sin(angle * 4 + 0.6) * 0.018 + Math.sin(angle * 7) * 0.012,
  );
  return kneaded(whole, ([x, y, z], [nx, ny, nz]) => {
    if (y < 0.3 || ny < 0.2) return [x, y, z];
    const deep = cutAt(x, z) * 0.2;
    const lump = (mottle(x * 2, z * 2, 5) - 0.5) * 0.07;
    return [x + nx * lump, y - deep + lump, z + nz * lump];
  });
}

function stalk(): Cast {
  const trunk = lathe(
    [
      [0, -0.62],
      [0.5, -0.56],
      [0.66, -0.2],
      [0.56, 0.4],
      [0.46, 1],
      [0.5, NECK],
      [0.56, NECK + 0.2],
    ],
    (u, v) => {
      const line = Math.sin(u * TAU * 13 + v * 5) > 0.55 ? 0.35 : 0;
      const low = clamp((0.34 - v) * 2.4, 0, 1);
      return {
        raw: mixPaint(paintOf(0xf8eed6), paintOf(0xc79a63), Math.max(line, low * 0.8)),
        done: mixPaint(paintOf(0xe9cf9b), paintOf(0x94602f), Math.max(line, low * 0.8)),
        shine: 0.85,
      };
    },
    26,
    4,
    (angle, v) => 1 + Math.sin(angle * 5) * 0.035 * (1 - v),
  );
  const arm = (way: number) =>
    tube(
      (v): Point => [
        0.18 + Math.sin(v * 2.6) * 0.5,
        0.98 - v * 0.62,
        way * (0.42 + Math.sin(v * Math.PI * 0.8) * 0.36),
      ],
      (v) => 0.13 * (1 - v * 0.2),
      () => ({ raw: paintOf(0xf3e6c8), done: paintOf(0xdcb878), shine: 0.8 }),
      8,
      10,
    );
  return joined([trunk, arm(1), arm(-1)]);
}

export class Shiitake extends Figure<Joint> {
  protected override readonly moves: Moves<Joint> = {
    attack: [
      {
        wind: { nod: -0.5, bend: -0.12, squash: 0.12 },
        hit: { nod: 0.72, bend: 0.22, ahead: 0.3 },
      },
    ],
    a: [{ wind: { nod: -0.7, bend: -0.24, ahead: -0.4 }, hit: { nod: 0.8, bend: 0.34 } }],
    b: [{ wind: { squash: 0.34, nod: 0.2 }, hit: { brim: 0.2, squash: -0.18, lift: 0.7 } }],
    ult: [
      {
        wind: { squash: 0.36, nod: 0.6, brim: -0.18 },
        hit: { squash: -0.3, nod: -0.62, brim: 0.5, lift: 0.8 },
      },
    ],
  };
  readonly #hat = new Group();
  readonly #stalk: Limb;

  constructor(side: Side) {
    super(side, "shiitake", 1.03);
    this.#stalk = this.part("stalk", stalk, this.body, -0.5);
    this.part("cap", cap, this.#hat);
    this.part(
      "band",
      () => headband({ at: 0.56, radius: () => 1.63, high: 0.28, long: 1.7, out: 1, around: 56 }),
      this.#hat,
    );
    this.body.add(this.#hat);
  }

  protected override rest({ stride, speed, clock, hero, ahead, aura }: Moment): Posed<Joint> {
    const share = clamp(speed / 6, 0, 1);
    const step = (stride / 1.9) * Math.PI;
    return {
      bend: clamp(ahead * 0.012, -0.12, 0.12) + Math.sin(clock * 1.9 + hero.id) * 0.03,
      sway: Math.sin(step) * 0.1 * share,
      nod: 0.14 + share * 0.16 + Math.sin(clock * 1.9 + hero.id + 0.8) * 0.05,
      lift: Math.abs(Math.sin(step)) * 0.34 * share,
      roll: Math.sin(step) * 0.08 * share,
      brim: aura === "kasa" ? 0.6 : 0,
    };
  }

  protected override shape(): void {
    const bend = this.joint("bend");
    const sway = this.joint("sway");
    this.#stalk.flesh.lean(bend, sway);
    const long = NECK + 0.5;
    this.#hat.position.set((bend * long * long) / 2, NECK + 0.12, (sway * long * long) / 2);
    this.#hat.rotation.set(sway * long, 0, -bend * long - this.joint("nod") * 0.62);
    const brim = clamp(this.joint("brim"), -0.3, 1);
    this.#hat.scale.set(1 + brim * 0.62, 1 - brim * 0.42, 1 + brim * 0.62);
  }
}

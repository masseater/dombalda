import { clamp, mix } from "#/math.ts";
import { mixPaint, paintOf } from "#/gloss/index.ts";
import { mottle, sheet, spline, vein } from "#/mold/index.ts";
import type { Cast, Coat } from "#/mold/index.ts";
import type { Side } from "#/rules/index.ts";
import { Figure } from "./figure.ts";
import type { Limb, Moment, Moves, Posed } from "./figure.ts";
import { headband } from "./headband.ts";

type Joint = "whip" | "twist" | "swirl";

const NECK = 0.6;
const RED = paintOf(0xb3252a);
const DEEP = paintOf(0x86141d);
const FAT = paintOf(0xfbeadb);
const BROWN = paintOf(0x9a6b4c);
const DARK = paintOf(0x6b4430);
const TALLOW = paintOf(0xe2cba6);

const LINE = spline([
  [-1.75, 0.02, 0],
  [-1.2, -0.12, 0],
  [-0.62, 0.35, 0],
  [-0.42, 1.2, 0],
  [-0.34, 2.05, 0],
  [0.05, 2.95, 0],
  [0.85, 3.3, 0],
  [1.5, 2.86, 0],
  [1.62, 2.3, 0],
]);

function pinch(v: number): number {
  return Math.exp(-(((v - NECK) / 0.11) ** 2));
}

function marble(u: number, v: number): Coat {
  const warp = mottle(u * 3, v * 5, 7) * 1.6;
  const streak = vein(u * 6 + warp, v * 9 - warp * 1.4, 3);
  const fine = vein(u * 13 - warp, v * 17 + warp, 11);
  const rim = clamp((0.13 + mottle(v * 7, 2) * 0.05 - u) * 26, 0, 1);
  const fat = Math.max(rim, clamp((streak - 0.8) * 7, 0, 1), clamp((fine - 0.88) * 7, 0, 1) * 0.8);
  const tone = mottle(u * 4, v * 6, 21);
  const edge = Math.abs(u - 0.5) * 2;
  const tail = clamp((0.34 - v) / 0.34, 0, 1);
  const hood = clamp((v - 0.84) / 0.16, 0, 1);
  return {
    raw: mixPaint(mixPaint(RED, DEEP, tone), FAT, fat),
    done: mixPaint(mixPaint(BROWN, DARK, tone), TALLOW, fat),
    shine: mix(1.15, 1.5, fat),
    loose: clamp(tail * 0.95 + hood * 0.35 + edge ** 3 * 0.16, 0, 1),
    beat: clamp((edge - 0.45) * 1.8, 0, 1) * (Math.sin(v * 46 + u * 6) * 0.5 + 0.5),
  };
}

function slice(): Cast {
  return sheet(
    0.13,
    (u, v) => {
      const [x, y] = LINE(v);
      const tied = pinch(v);
      const wide = mix(1.42 - v * 0.2, 0.52, tied) * (1 - clamp((v - 0.93) * 6, 0, 0.45));
      const side = (u - 0.5) * 2;
      const fold = Math.cos(side * 7.4) * (0.05 + tied * 0.16 + (1 - v) * 0.1);
      const cup = -(side ** 2) * (0.34 + clamp(v - 0.7, 0, 1) * 1.1);
      const frill = Math.sin(v * 24 + side * 2) * 0.07 * Math.abs(side) ** 3;
      return [x + fold + cup, y + frill + (v < 0.2 ? side ** 2 * 0.2 : 0), side * wide];
    },
    marble,
    30,
    58,
  );
}

function throat(): Cast {
  return headband({
    at: LINE(NECK)[1] - 0.06,
    radius: (angle) => 0.44 + Math.abs(Math.sin(angle)) * 0.22,
    high: 0.5,
    out: 0.9,
    fall: 0.7,
    long: 1.5,
  });
}

export class Gyu extends Figure<Joint> {
  protected override readonly moves: Moves<Joint> = {
    attack: [
      { wind: { yaw: 1, whip: -0.3 }, hit: { yaw: -1.1, whip: 0.34, ahead: 0.5 } },
      { wind: { yaw: -1, whip: -0.3 }, hit: { yaw: 1.1, whip: 0.34, ahead: 0.5 } },
      {
        wind: { whip: -0.62, ahead: -0.6, lift: 0.4 },
        hit: { whip: 0.92, ahead: 0.75, squash: 0.08 },
      },
    ],
    a: [{ wind: { whip: -0.55, ahead: -0.8 }, hit: { whip: 0.72, ahead: 0.9 } }],
    b: [{ wind: { yaw: 1.5, whip: -0.2, squash: 0.14 }, hit: { yaw: -0.9, whip: 0.45 } }],
    ult: [
      {
        wind: { squash: 0.3, whip: -0.3, twist: 0.8 },
        hit: (secs) => ({ yaw: -secs * 17, whip: 0.2 + Math.sin(secs * 21) * 0.3, lift: 0.7 }),
      },
    ],
  };
  readonly #sheet: Limb;
  readonly #tie: Limb;

  constructor(side: Side) {
    super(side, "gyu", 1.1);
    this.#sheet = this.part("slice", slice);
    this.#tie = this.part("tie", throat);
  }

  protected override rest({ clock, hero, speed, ahead, cooked }: Moment): Posed<Joint> {
    const share = clamp(speed / 7, 0, 1);
    return {
      whip: clamp(ahead * -0.018, -0.2, 0.2) + Math.sin(clock * 2.1 + hero.id) * 0.05,
      lean: share * 0.12,
      lift: 0.12 + Math.sin(clock * 3.1 + hero.id) * 0.07,
      twist: Math.sin(clock * 4.2 + hero.id * 2) * 0.05 * (1 + share),
      swirl: 0.05 + cooked * 0.3,
    };
  }

  protected override shape(): void {
    for (const { flesh } of [this.#sheet, this.#tie]) {
      flesh.lean(this.joint("whip"), this.joint("twist"));
      flesh.flow.w = this.joint("swirl");
    }
  }
}

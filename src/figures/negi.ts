import { clamp, mix, TAU } from "#/math.ts";
import { mixPaint, paintOf } from "#/gloss/index.ts";
import { joined, skin, strand } from "#/mold/index.ts";
import type { Cast, Coat, Point } from "#/mold/index.ts";
import type { Side } from "#/rules/index.ts";
import { Figure } from "./figure.ts";
import type { Limb, Moment, Moves, Posed } from "./figure.ts";
import { headband } from "./headband.ts";

type Joint = "bend" | "sway" | "bloom";

const RAW_WHITE = paintOf(0xf4f3e2);
const RAW_LIME = paintOf(0xa9cf6a);
const RAW_GREEN = paintOf(0x2f7d3a);
const DONE_WHITE = paintOf(0xefe3b0);
const DONE_LIME = paintOf(0x9ab74a);
const DONE_GREEN = paintOf(0x356325);
const FOOT = -1.3;
const CROWN = 2.7;

function hue(y: number, vein: number): Coat {
  const lime = clamp((y - 1.5) / 0.9, 0, 1);
  const green = clamp((y - 2.3) / 0.9, 0, 1);
  const line = vein > 0.86 ? 0.4 : 0;
  return {
    raw: mixPaint(
      mixPaint(mixPaint(RAW_WHITE, RAW_LIME, lime), RAW_GREEN, green),
      RAW_LIME,
      line * (0.25 + green),
    ),
    done: mixPaint(
      mixPaint(mixPaint(DONE_WHITE, DONE_LIME, lime), DONE_GREEN, green),
      DONE_LIME,
      line * (0.25 + green),
    ),
    shine: 1.15,
  };
}

function stem(): Cast {
  return skin({
    across: 30,
    along: 40,
    loop: true,
    shape: (u, v) => {
      const angle = -u * TAU;
      const shaft = Math.min(1, v / 0.86);
      const cap = clamp((v - 0.86) / 0.14, 0, 1);
      const y = mix(FOOT, CROWN, shaft) + Math.sin(cap * Math.PI * 0.5) * 0.4;
      const bulb = Math.exp(-(((y + 0.8) / 0.55) ** 2)) * 0.1;
      const ridge = Math.sin(angle * 9) * 0.01;
      const r = (0.56 + bulb + ridge) * Math.cos(cap * Math.PI * 0.5);
      return [Math.cos(angle) * r, y, Math.sin(angle) * r];
    },
    coat: (u, _, at) => hue(at[1], Math.sin(u * TAU * 11) * 0.5 + 0.5),
  });
}

function frond(turn: number, from: number, long: number, droop: number, wide: number): Cast {
  const shape = (u: number, v: number): Point => {
    const half = (u - 0.5) * 2;
    const taper = Math.sin(Math.min(1, 0.32 + v * 0.75) * Math.PI) ** 0.6;
    const span = wide * taper;
    const wrap = mix(1.35, 0.55, Math.min(1, v * 2.4));
    const across = Math.sin(half * wrap) * span;
    const cup = (1 - Math.cos(half * wrap)) * span * 0.9;
    const angle = v * droop;
    const out = 0.52 + ((1 - Math.cos(angle)) / droop) * long;
    const up = from + (Math.sin(angle) / droop) * long;
    const x = out - cup * Math.cos(angle);
    const y = up + cup * Math.sin(angle);
    return [
      x * Math.cos(turn) - across * Math.sin(turn),
      y,
      x * Math.sin(turn) + across * Math.cos(turn),
    ];
  };
  return skin({
    across: 14,
    along: 22,
    shape,
    coat: (u, v) => ({
      ...hue(from + 0.4 + v * 2.2, Math.sin(u * 46) * 0.5 + 0.5),
      loose: v ** 1.4 * 0.7,
      beat: v,
    }),
  });
}

function foot(): Cast {
  return skin({
    across: 24,
    along: 6,
    loop: true,
    shape: (u, v) => {
      const angle = u * TAU;
      const r = 0.6 * (1 - v);
      return [Math.cos(angle) * r, FOOT - v * 0.04, Math.sin(angle) * r];
    },
    coat: (_, v) => ({
      raw: Math.sin(v * 26) > 0 ? RAW_WHITE : RAW_LIME,
      done: Math.sin(v * 26) > 0 ? DONE_WHITE : DONE_LIME,
      shine: 1,
    }),
  });
}

function whiskers(): Cast {
  return joined(
    Array.from({ length: 11 }, (_, at) => {
      const turn = at * 2.4;
      const far = 0.18 + (at % 3) * 0.13;
      const [x, z] = [Math.cos(turn), Math.sin(turn)];
      return strand(
        [
          [x * far, FOOT + 0.05, z * far],
          [x * (far + 0.12), FOOT - 0.3, z * (far + 0.12)],
          [x * (far + 0.5), FOOT - 0.42, z * (far + 0.5)],
          [x * (far + 0.8), FOOT - 0.2, z * (far + 0.8)],
        ],
        (v) => 0.055 * (1 - v * 0.7),
        (_u, v) => ({ raw: RAW_WHITE, done: DONE_WHITE, shine: 0.8, loose: v }),
        5,
        10,
      );
    }),
  );
}

function negiCast(): Cast {
  return joined([
    stem(),
    foot(),
    frond(0.3, 2.3, 3.3, 1.7, 0.62),
    frond(2.5, 2.45, 2.9, 2.1, 0.58),
    frond(4.5, 2.6, 2.7, 1.25, 0.52),
    frond(1.4, 2.75, 1.9, 0.7, 0.42),
    headband({ at: 1.55, radius: () => 0.57, out: 1, fall: 0.5, high: 0.5 }),
    whiskers(),
  ]);
}

export class Negi extends Figure<Joint> {
  protected override readonly moves: Moves<Joint> = {
    attack: [
      {
        wind: { bend: -0.3, yaw: 0.7 },
        hit: { bend: 0.42, yaw: -0.5, ahead: 0.3 },
      },
    ],
    a: [
      {
        wind: { bend: 0.34, squash: 0.32, ahead: -0.3 },
        hit: { bend: 0.16, squash: -0.26, ahead: -0.7 },
      },
    ],
    b: [
      {
        wind: { squash: 0.3 },
        hit: (secs) => ({ yaw: secs * 20, squash: -0.2, lift: 0.8 }),
      },
    ],
    ult: [
      {
        wind: { squash: 0.36, bloom: -0.4 },
        hit: (secs) => ({ squash: -0.32, lift: 1.1, bloom: 1.3, yaw: secs * 14 }),
      },
    ],
  };
  readonly #stem: Limb;

  constructor(side: Side) {
    super(side, "negi", 1.04);
    this.#stem = this.part("stem", negiCast, this.body, -0.4);
  }

  protected override rest({
    ahead,
    aside,
    clock,
    hero,
    cooked,
    stride,
    speed,
  }: Moment): Posed<Joint> {
    const soft = 0.6 + cooked * 0.5;
    const share = clamp(speed / 7, 0, 1);
    const step = (stride / 2) * Math.PI;
    return {
      bend: clamp(ahead * -0.014 * soft, -0.24, 0.24) + 0.03,
      sway:
        clamp(aside * -0.014 * soft, -0.24, 0.24) +
        Math.sin(clock * 1.9 + hero.id * 2) * 0.05 * soft,
      lift: 0.36 + Math.abs(Math.sin(step)) * 0.4 * share,
      roll: Math.sin(step) * 0.07 * share,
      squash: Math.cos(step * 2) * 0.05 * share,
    };
  }

  protected override shape(): void {
    const { flesh } = this.#stem;
    flesh.lean(this.joint("bend"), this.joint("sway"));
    flesh.flow.w = this.joint("bloom") * 0.5;
  }
}

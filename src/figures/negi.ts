import { chase, clamp, mix, TAU } from "#/math.ts";
import { mixPaint, paintOf } from "#/gloss/index.ts";
import { kitOf } from "#/heroes/index.ts";
import { joined, skin } from "#/mold/index.ts";
import type { Cast, Coat, Point } from "#/mold/index.ts";
import type { HeroState, Side } from "#/rules/index.ts";
import { Figure, mould } from "./figure.ts";
import { headband } from "./headband.ts";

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
    coat: (u, v) => hue(from + 0.4 + v * 2.2, Math.sin(u * 46) * 0.5 + 0.5),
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

function negiCast(): Cast {
  return joined([
    stem(),
    foot(),
    frond(0.3, 2.3, 3.3, 1.7, 0.62),
    frond(2.5, 2.45, 2.9, 2.1, 0.58),
    frond(4.5, 2.6, 2.7, 1.25, 0.52),
    frond(1.4, 2.75, 1.9, 0.7, 0.42),
    headband(1.55, () => 0.57, Math.PI, { out: 1, fall: 0.5 }),
  ]);
}

const MOULD = mould(negiCast, { size: 1.04, float: 0.35, depth: 5.4, pivot: -0.4 });

export class Negi extends Figure {
  #leanX = 0;
  #leanZ = 0;

  constructor(side: Side) {
    super(side, MOULD);
    this.root.add(this.body);
  }

  protected override act(hero: HeroState, since: number, clock: number, secs: number): number {
    const kit = kitOf("negi");
    const { vx, vz } = this.motion;
    const cos = Math.cos(hero.face);
    const sin = Math.sin(hero.face);
    const soft = 0.6 + this.flesh.done * 0.5;
    let forward = -(vx * cos + vz * sin) * 0.016 * soft + 0.02;
    let sideways =
      -(vz * cos - vx * sin) * 0.016 * soft + Math.sin(clock * 1.7 + hero.id * 2) * 0.03 * soft;
    let squash = 0;
    if (hero.act === "attack") {
      const beat = kit.attack[0]!;
      const wind = clamp(since / beat.windup, 0, 1);
      const out = clamp((since - beat.windup) / 0.1, 0, 1);
      const back = clamp((since - beat.windup - 0.1) / beat.recover, 0, 1);
      forward += -wind * 0.3 * (1 - out) + out * (1 - back) * 0.42;
    } else if (hero.act === "a") {
      const wind = clamp(since / kit.a.windup, 0, 1);
      const out = clamp((since - kit.a.windup) / 0.08, 0, 1);
      const back = clamp((since - kit.a.windup - 0.08) / 0.3, 0, 1);
      forward += wind * 0.36 * (1 - out) + out * (1 - back) * 0.22;
      squash = wind * 0.3 * (1 - out) - out * (1 - back) * 0.24;
    } else if (hero.act === "ult") {
      const wind = clamp(since / kit.ult.windup, 0, 1);
      const out = clamp((since - kit.ult.windup) / 0.12, 0, 1);
      squash = wind * 0.34 * (1 - out) - out * 0.3 * (1 - clamp((since - 0.55) / 0.3, 0, 1));
    }
    this.#leanX = chase(this.#leanX, forward, 22, secs);
    this.#leanZ = chase(this.#leanZ, sideways, 22, secs);
    this.flesh.bend.set(this.#leanX, this.#leanZ);
    this.body.scale.set(1 + squash * 0.4, 1 - squash, 1 + squash * 0.4);
    return 0;
  }
}

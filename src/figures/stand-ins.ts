import { chase, clamp, mix, TAU } from "#/math.ts";
import { mixPaint, paintOf } from "#/gloss/index.ts";
import { actionOf } from "#/heroes/index.ts";
import { ball, block, joined, lathe, placed, skin, tube } from "#/mold/index.ts";
import type { Cast, Coat } from "#/mold/index.ts";
import type { HeroId, HeroState, Side } from "#/rules/index.ts";
import { Figure, mould } from "./figure.ts";
import type { Mould } from "./figure.ts";
import { headband } from "./headband.ts";

type Stand = Exclude<HeroId, "ebi" | "negi">;

const cooked = (raw: number, done: number, shine = 1.1): Coat => ({
  raw: paintOf(raw),
  done: paintOf(done),
  shine,
});
const FLOW = { out: 0.8, fall: 0.8 };

function tofu(): Cast {
  const coat = cooked(0xfaf6ea, 0xf2dfb4, 0.9);
  return joined([
    placed(
      block([1.25, 1.35, 1.25], () => coat, 0.2),
      { at: [0, 1, 0] },
    ),
    headband(1.55, () => 1.26, Math.PI, FLOW),
  ]);
}

function gyu(): Cast {
  const sheet = skin({
    across: 24,
    along: 40,
    shape: (u, v) => [
      Math.sin(v * 7.5) * 0.55,
      -0.6 + v * 3.2,
      (u - 0.5) * 2.5 * (1 - (v - 0.5) ** 2 * 0.5) + Math.sin(v * 9) * 0.1,
    ],
    coat: (u, v) => {
      const fat = clamp(
        Math.sin(u * 23 + Math.sin(v * 17) * 2) * Math.sin(v * 31 + u * 9) * 3,
        0,
        1,
      );
      return {
        raw: mixPaint(paintOf(0xc23b34), paintOf(0xf6d9cf), fat),
        done: mixPaint(paintOf(0x8f6148), paintOf(0xcdb39a), fat),
        shine: 1.2,
      };
    },
  });
  return joined([sheet, headband(1.7, () => 0.72, Math.PI, FLOW)]);
}

function mochi(): Cast {
  return joined([
    placed(
      ball(
        1.5,
        (_, v) => ({
          raw: paintOf(0xfdfaf0),
          done: mixPaint(paintOf(0xfaf0d8), paintOf(0xb8742c), clamp((v - 0.72) * 4, 0, 1)),
          shine: 1.2,
        }),
        28,
      ),
      { at: [0, 0.8, 0], size: [1, 0.86, 1] },
    ),
    headband(1.2, () => 1.42, Math.PI, FLOW),
  ]);
}

function hamaguri(): Cast {
  const half = (way: 1 | -1) =>
    placed(
      ball(
        1.6,
        (u, v) => {
          const rib = Math.sin(v * 46) > 0.5 ? 0.35 : 0;
          return {
            raw: mixPaint(
              paintOf(0xd8c19a),
              paintOf(0x6b4a33),
              rib + (Math.sin(u * 31) > 0.6 ? 0.3 : 0),
            ),
            done: mixPaint(paintOf(0xefdcb8), paintOf(0x9a6a45), rib),
            shine: 1.3,
          };
        },
        30,
      ),
      { at: [0, 0.75 + way * 0.32, 0], size: [1, 0.42, 1.1], turn: [0, 0, way * 0.16] },
    );
  return joined([
    half(1),
    half(-1),
    placed(
      ball(1.1, () => cooked(0xe9b98a, 0xf2c27a), 18),
      { at: [0.2, 0.75, 0], size: [1, 0.36, 1] },
    ),
    headband(1.25, () => 1.02, Math.PI, FLOW),
  ]);
}

function shiitake(): Cast {
  const cap = lathe(
    [
      [0.45, 1.5],
      [1.75, 1.45],
      [2, 1.75],
      [1.6, 2.4],
      [0.8, 2.75],
      [0, 2.82],
    ],
    (u, v) => {
      const cross = Math.abs(Math.sin(u * TAU * 2)) < 0.16 && v > 0.55 ? 1 : 0;
      return {
        raw: mixPaint(paintOf(0x7a4a2a), paintOf(0xf4e6c8), v < 0.2 ? 1 : cross),
        done: mixPaint(paintOf(0x5a3018), paintOf(0xe9cf9a), v < 0.2 ? 1 : cross),
        shine: 1,
      };
    },
    40,
  );
  const stem = lathe(
    [
      [0, -0.7],
      [0.62, -0.6],
      [0.5, 0.4],
      [0.55, 1.6],
    ],
    () => cooked(0xf4ead2, 0xe4cd9c, 0.8),
  );
  return joined([cap, stem, headband(0.7, () => 0.55, Math.PI, FLOW)]);
}

function kani(): Cast {
  const shell = cooked(0x7d4a3a, 0xe2411c, 1.4);
  const parts: Cast[] = [
    placed(
      ball(1.4, () => shell, 26),
      { at: [0, 0.8, 0], size: [0.85, 0.55, 1.2] },
    ),
    headband(1.15, () => 1.02, Math.PI, FLOW),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      placed(
        ball(0.62, () => shell, 18),
        { at: [1.75, 1.1, side * 1.5], size: [1.3, 0.7, 0.8] },
      ),
      tube(
        (v) => [mix(0.5, 1.4, v), 0.8 + Math.sin(v * 3) * 0.3, side * mix(1.1, 1.6, v)],
        () => 0.2,
        () => shell,
      ),
    );
    for (const at of [0, 1, 2])
      parts.push(
        tube(
          (v) => [
            -0.1 - at * 0.45,
            0.7 + Math.sin(v * 2.6) * 0.5 - v * 1.1,
            side * (1.2 + v * 1.4),
          ],
          (v) => 0.15 * (1 - v * 0.7),
          () => shell,
        ),
      );
  }
  return joined(parts);
}

const MOULDS: Record<Stand, Mould> = {
  tofu: mould(tofu, { size: 1.15, float: 0.3, depth: 4.6, pivot: 0 }),
  gyu: mould(gyu, { size: 1.05, float: 0.3, depth: 4.6, pivot: 0 }),
  mochi: mould(mochi, { size: 1.15, float: 0.2, depth: 4.6, pivot: 0 }),
  hamaguri: mould(hamaguri, { size: 1.1, float: 0.2, depth: 4.6, pivot: 0 }),
  shiitake: mould(shiitake, { size: 1.1, float: 0.3, depth: 4.8, pivot: 0 }),
  kani: mould(kani, { size: 1.05, float: 0.2, depth: 4.6, pivot: 0 }),
};

export class StandIn extends Figure {
  #lean = 0;
  #squash = 0;

  constructor(side: Side, hero: Stand) {
    super(side, MOULDS[hero]);
    this.root.add(this.body);
  }

  protected override act(hero: HeroState, since: number, clock: number, secs: number): number {
    const { vx, vz } = this.motion;
    let lean = (vx * Math.cos(hero.face) + vz * Math.sin(hero.face)) * -0.012;
    let squash = Math.sin(clock * 2.4 + hero.id) * 0.02;
    if (hero.act !== "none") {
      const move = actionOf(hero.hero, hero.act, hero.step);
      const wind = clamp(since / Math.max(0.05, move.windup), 0, 1);
      const out = clamp((since - move.windup) / 0.1, 0, 1);
      const back = clamp((since - move.windup - (move.hold ?? 0) - 0.1) / move.recover, 0, 1);
      lean += out * (1 - back) * 0.24 - wind * (1 - out) * 0.16;
      squash += wind * (1 - out) * 0.2 - out * (1 - back) * 0.16;
    }
    this.#lean = chase(this.#lean, lean, 24, secs);
    this.#squash = chase(this.#squash, squash, 24, secs);
    this.flesh.bend.set(this.#lean, 0);
    this.body.scale.set(1 + this.#squash * 0.5, 1 - this.#squash, 1 + this.#squash * 0.5);
    return 0;
  }
}

import { Group, Mesh } from "three/webgpu";
import { chase, clamp, ease, mix, TAU } from "#/math.ts";
import type { Shade } from "#/broth/index.ts";
import { Flock, Stance } from "#/flock/index.ts";
import { coated, mixPaint, paintOf } from "#/gloss/index.ts";
import { geometryOf, joined, lathe, mottle, tube, RESIN, painted } from "#/mold/index.ts";
import type { Cast, Coat } from "#/mold/index.ts";
import { LADLE_RULE, TICKS } from "#/rules/index.ts";
import type { FlowState } from "#/rules/index.ts";

const STEEL = paintOf(0xc9ccc8);
const WORN = paintOf(0x8f9089);
const FOAM = paintOf(0xfffdf4);
const OIL = paintOf(0xf2b84a);
const DEEP = paintOf(0x8a4a22);
const LIP = 1.9;
const TALL = 13;
const HIGH = 17;
const AWAY = 72;
const RATE = 14;
const FLOWS = 4;
const TWIST = 6.5;

const steel = (worn: number): Coat => painted(mixPaint(STEEL, WORN, worn), 2.3);

function scoop(): Cast {
  return joined([
    lathe(
      [
        [0, -3.4],
        [2.8, -2.9],
        [4.6, -0.8],
        [5, 0.6],
        [5.15, 0.86],
        [4.7, 0.8],
        [4.2, -0.8],
        [2.6, -2.5],
        [0, -3],
      ],
      (_, v) => steel(clamp(Math.abs(v - 0.45) * 0.7, 0, 0.5)),
      52,
      4,
    ),
    tube(
      (v) => [-4.6 - v * 9, 0.4 + v * 52, 0],
      (v, angle) => mix(0.62, 0.95, v) * (0.7 + Math.abs(Math.cos(angle)) * 0.6),
      (_, v) => steel(v < 0.03 ? 0.6 : 0.1),
      14,
      24,
    ),
  ]);
}

function stream(phase: number): Cast {
  const beat = (phase / FLOWS) * TAU;
  const ropy = (v: number, angle: number) =>
    1 +
    Math.sin(v * 19 - beat + Math.sin(angle)) * 0.1 +
    Math.cos(angle * 3 + v * 6) * 0.13 +
    Math.cos(angle * 5 - v * 11 + beat) * 0.09;
  return tube(
    (v) => [
      (Math.sqrt(v) - 1) * LIP + Math.sin(v * 6 - beat) * 0.2 * v,
      -v * TALL,
      Math.cos(v * 5 + beat) * 0.16 * v,
    ],
    (v, angle) => (1.5 - v * 0.55 + clamp((v - 0.93) * 9, 0, 1) * 0.8) * ropy(v, angle),
    (u, v) => {
      const angle = u * TAU + v * TWIST;
      const curl = Math.sin(angle * 3 + v * 17 - beat);
      const foam = clamp((v - 0.9) * 12 + curl * 0.6, 0, 1);
      const oil = clamp((Math.sin(u * TAU * 2 + beat) - 0.86) * 11, 0, 1) * (1 - foam);
      const deep = clamp(1 - ropy(v, angle), 0, 0.3);
      return swirled(foam, oil, deep);
    },
    30,
    44,
    TWIST,
  );
}

function swirled(foam: number, oil: number, deep: number): Coat {
  const paint = mixPaint(mixPaint(DEEP, OIL, oil), FOAM, foam);
  return { ...RESIN, raw: paint, done: paint, dyed: 1 - Math.max(foam, oil * 0.8, deep) };
}

const surface = (): Cast =>
  lathe(
    [
      [0, 0],
      [0.7, 0.02],
      [0.96, 0.05],
      [1, -0.1],
    ],
    (_, __, [x, y, z]) => {
      const drop = clamp((mottle(x * 4.5 + 3, z * 4.5) - 0.66) * 12, 0, 1);
      return swirled(clamp((y - 0.04) * 90, 0, 1), drop, 0);
    },
    48,
    8,
  );

export class Ladle {
  readonly root = new Group();
  readonly #scoop = new Mesh(geometryOf(scoop()), coated());
  readonly #streams = Array.from({ length: FLOWS }, (_, at) => new Flock(stream(at), 1));
  readonly #full = new Flock(surface(), 1);
  readonly #stance = new Stance();
  readonly #turn: () => number;
  #high = AWAY;
  #tip = 0;
  #left = 1;
  #x = 0;
  #z = 0;

  constructor(turn: () => number) {
    this.#turn = turn;
    this.root.add(this.#scoop, this.#full.mesh, ...this.#streams.map((flock) => flock.mesh));
  }

  get shades(): Shade[] {
    const dark = clamp(1 - this.#high / 46, 0, 1) * 0.6;
    if (dark === 0) return [];
    const { x, z } = this.#scoop.position;
    return [{ x, z, toX: x, toZ: z, wide: 5.5 + this.#high * 0.08, dark }];
  }

  renew(): void {
    this.#high = AWAY;
    this.#tip = 0;
    this.#left = 1;
  }

  draw(flow: FlowState, secs: number): void {
    const since = flow.ladleSince / TICKS;
    const pouring = flow.ladle === "pour";
    const aiming = flow.ladle === "aim";
    if (this.#high > AWAY - 4 && aiming) {
      this.#x = flow.ladleX;
      this.#z = flow.ladleZ;
      this.#left = 1;
    }
    const high = aiming ? mix(AWAY, HIGH, ease(since / LADLE_RULE.aim)) : pouring ? HIGH : AWAY;
    this.#high = chase(this.#high, high, aiming ? 9 : 5, secs);
    this.#tip = chase(this.#tip, pouring ? 1 : 0, 6, secs);
    if (pouring) this.#left = clamp(1 - since / LADLE_RULE.pour, 0, 1);
    if (flow.ladle !== "away") {
      this.#x = chase(this.#x, flow.ladleX, 8, secs);
      this.#z = chase(this.#z, flow.ladleZ, 8, secs);
    }
    this.#scoop.visible = this.#high < AWAY - 2;
    const turn = this.#turn();
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const lean = this.#tip * (0.5 + (1 - this.#left) * 0.72);
    const reach = (LIP + 5 * Math.cos(lean) + 0.8 * Math.sin(lean)) * this.#tip;
    const x = this.#x - cos * reach;
    const z = this.#z - sin * reach;
    const lip = this.#high - 5 * Math.sin(lean) + 0.8 * Math.cos(lean);
    this.#scoop.position.set(x, this.#high, z);
    this.#scoop.rotation.set(0, -turn, -lean);
    this.#full.begin();
    if (this.#scoop.visible && this.#left > 0.04) {
      const wide = mix(1.6, 4.5, Math.sqrt(this.#left));
      this.#stance.at(
        x + cos * this.#tip * (5 - wide) * 0.8,
        this.#high + mix(-2.4, 0.42, Math.sqrt(this.#left)),
        z + sin * this.#tip * (5 - wide) * 0.8,
      );
      this.#full.add(this.#stance.size(wide).matrix, flow.ladleSide);
    }
    this.#full.end();
    const flowing = pouring ? clamp((since - 0.12) * 6, 0, 1) : 0;
    const thin = clamp((LADLE_RULE.pour - since) * 3, 0, 1);
    this.#streams.forEach((flock, at) => {
      flock.begin();
      if (flowing > 0 && Math.floor(since * RATE) % FLOWS === at) {
        this.#stance
          .at(this.#x, lip + 0.35, this.#z)
          .turn(-turn)
          .size(1, ((lip + 0.5) / TALL) * flowing, mix(0.35, 1.1, thin));
        flock.add(this.#stance.matrix, flow.ladleSide);
      }
      flock.end();
    });
  }
}

import { Group, Mesh } from "three/webgpu";
import { chase, clamp, ease, mix } from "#/math.ts";
import { Flock, SOUPS, Stance } from "#/flock/index.ts";
import { coated, paintOf } from "#/gloss/index.ts";
import { geometryOf, joined, lathe, tube } from "#/mold/index.ts";
import type { Cast, Coat } from "#/mold/index.ts";
import { LADLE_RULE, TICKS } from "#/rules/index.ts";
import type { FlowState } from "#/rules/index.ts";

const STEEL: Coat = { raw: paintOf(0xc9ccc8), done: paintOf(0xc9ccc8), shine: 2.2 };
const RESIN: Coat = { raw: [1, 1, 1], done: [1, 1, 1], shine: -1.5 };
const HIGH = 17;

function scoop(): Cast {
  return joined([
    lathe(
      [
        [0, -3.4],
        [2.8, -2.9],
        [4.6, -0.8],
        [4.9, 0.6],
        [4.6, 0.7],
        [4.2, -0.8],
        [2.6, -2.5],
        [0, -3],
      ],
      () => STEEL,
      44,
    ),
    tube(
      (v) => [-4.6 - v * 9, 0.4 + v * 46, 0],
      (v) => mix(0.7, 0.9, v),
      () => STEEL,
      12,
      12,
    ),
  ]);
}

export class Ladle {
  readonly root = new Group();
  readonly #scoop = new Mesh(geometryOf(scoop()), coated());
  readonly #stream = new Flock(
    tube(
      (v) => [0, -v, 0],
      (v) => 1 - v * 0.25,
      () => RESIN,
      14,
      10,
    ),
    1,
    SOUPS,
  );
  readonly #stance = new Stance();
  readonly #turn: () => number;
  #high = 70;
  #tip = 0;

  constructor(turn: () => number) {
    this.#turn = turn;
    this.root.add(this.#scoop, this.#stream.mesh);
  }

  draw(flow: FlowState, clock: number, secs: number): void {
    const since = flow.ladleSince / TICKS;
    const pouring = flow.ladle === "pour";
    const aiming = flow.ladle === "aim";
    const high = aiming ? mix(60, HIGH, ease(since / LADLE_RULE.aim)) : pouring ? HIGH : 70;
    this.#high = chase(this.#high, high, aiming ? 8 : 5, secs);
    this.#tip = chase(this.#tip, pouring ? 1 : 0, 6, secs);
    this.#scoop.visible = this.#high < 68;
    const turn = this.#turn();
    const reach = 5 * this.#tip;
    this.#scoop.position.set(
      flow.ladleX - Math.cos(turn) * reach,
      this.#high,
      flow.ladleZ - Math.sin(turn) * reach,
    );
    this.#scoop.rotation.set(0, -turn, -this.#tip * 1.05);
    this.#stream.begin();
    const flowing = pouring ? clamp((since - 0.15) * 5, 0, 1) : 0;
    if (flowing > 0) {
      const wide = 1.5 + Math.sin(clock * 21) * 0.14;
      this.#stance.at(flow.ladleX, this.#high, flow.ladleZ).size(wide, this.#high * flowing, wide);
      this.#stream.add(this.#stance.matrix, flow.ladleSide);
    }
    this.#stream.end();
  }
}

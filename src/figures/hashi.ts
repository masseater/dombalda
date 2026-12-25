import { Group, Mesh } from "three/webgpu";
import { chase, clamp, ease, mix } from "#/math.ts";
import { coated, mixPaint, paintOf } from "#/gloss/index.ts";
import { geometryOf, tube } from "#/mold/index.ts";
import { HASHI_RULE, TICKS } from "#/rules/index.ts";
import type { FlowState } from "#/rules/index.ts";

const LONG = 74;

function stick(): Mesh {
  const lacquer = paintOf(0x8d1a12);
  const black = paintOf(0x17120f);
  const gold = paintOf(0xd9a441);
  const cast = tube(
    (v) => [v * LONG, 0, 0],
    (v) => mix(0.5, 1.5, v ** 0.8),
    (_, v) => {
      const at = v * LONG;
      const ring = (at > 15 && at < 15.7) || (at > 16.8 && at < 17.2) || (at > 46 && at < 47.4);
      const paint = ring
        ? gold
        : at < 15
          ? black
          : mixPaint(lacquer, black, clamp((at - 47) * 4, 0, 1));
      return { raw: paint, done: paint, shine: 1.5 };
    },
    20,
    222,
  );
  return new Mesh(geometryOf(cast), coated(0.2));
}

export class Hashi {
  readonly root = new Group();
  readonly #sticks = [stick(), stick()] as const;
  readonly #turn: () => number;
  #high = 60;
  #open = 3;
  #x = 0;
  #z = 0;

  constructor(turn: () => number) {
    this.#turn = turn;
    this.root.add(...this.#sticks);
    this.root.visible = false;
  }

  get tip(): { x: number; y: number; z: number } {
    return { x: this.#x, y: this.#high, z: this.#z };
  }

  draw(flow: FlowState, clock: number, secs: number): void {
    const since = flow.hashiSince / TICKS;
    const stage = flow.hashi;
    const bob = Math.sin(clock * 2.4) * 0.5;
    const [high, open, rate] =
      stage === "away"
        ? [60, 3, 2.2]
        : stage === "seek"
          ? [mix(26, 9, ease(since / 1.6)) + bob, 2.3, 6]
          : stage === "lock"
            ? [mix(10, 6.5, clamp(since / HASHI_RULE.lock, 0, 1)), HASHI_RULE.size + 0.5, 14]
            : stage === "snap"
              ? [0.6, 0.75, 34]
              : [mix(1, 58, ease(since / HASHI_RULE.lift)), 0.75, 30];
    if (!this.root.visible && stage !== "away") {
      this.#x = flow.hashiX;
      this.#z = flow.hashiZ;
      this.#high = 58;
    }
    this.#high = chase(this.#high, high, rate, secs);
    this.#open = chase(this.#open, open, rate, secs);
    if (stage !== "away") {
      this.#x = chase(this.#x, flow.hashiX, 14, secs);
      this.#z = chase(this.#z, flow.hashiZ, 14, secs);
    }
    this.root.visible = this.#high < 57 || stage !== "away";
    this.root.position.set(this.#x, this.#high, this.#z);
    const turn = this.#turn();
    this.root.rotation.y = -turn;
    this.#sticks.forEach((mesh, at) => {
      const way = at === 0 ? -1 : 1;
      mesh.position.set(way * this.#open * 0.5, 0, 0);
      const splay = Math.atan2(5 - this.#open * 0.5, LONG) * way;
      const lean = 0.98;
      mesh.rotation.set(0, 0, 0);
      mesh.rotation.order = "YZX";
      mesh.rotation.y = -(0.62 + splay * 1.1);
      mesh.rotation.z = lean;
    });
  }
}

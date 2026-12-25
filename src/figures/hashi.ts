import { Group, Mesh, Vector3 } from "three/webgpu";
import type { BufferGeometry } from "three/webgpu";
import { chase, clamp, ease, mix } from "#/math.ts";
import type { Shade } from "#/broth/index.ts";
import { coated, mixPaint, paintOf } from "#/gloss/index.ts";
import { geometryOf, tube, painted } from "#/mold/index.ts";
import { HASHI_RULE, TICKS } from "#/rules/index.ts";
import type { FlowState } from "#/rules/index.ts";

const LONG = 74;
const REACH = new Vector3(0.453, 0.83, 0.324);
const SPREAD = new Vector3(0.51, -0.541, 0.668);
const ASIDE = [0.42, 0.907] as const;
const ALONG = new Vector3(1, 0, 0);
const AWAY = 64;
const HOVER = 6.2;
const POISED = 12;
const SHUT = 0.75;
const CLICK = 0.62;

function stick(): BufferGeometry {
  const lacquer = paintOf(0xc22c1a);
  const black = paintOf(0x2a1a14);
  const gold = paintOf(0xe8b64c);
  const cast = tube(
    (v) => [v * LONG, 0, 0],
    (v) => mix(0.5, 1.5, v ** 0.8),
    (_, v) => {
      const at = v * LONG;
      const ring = (at > 7 && at < 8) || (at > 9 && at < 9.4) || (at > 46 && at < 47.4);
      const end = clamp(Math.max((7 - at) * 9, (at - 47) * 4), 0, 1);
      return painted(ring ? gold : mixPaint(lacquer, black, end), 1.7);
    },
    20,
    222,
  );
  return geometryOf(cast);
}

export function hoisted({ hashi, hashiSince }: FlowState): number {
  const since = hashiSince / TICKS;
  if (hashi === "seek") return mix(30, HOVER, ease(since / 1.3)) - clicked(since) * 0.7;
  if (hashi === "lock") {
    const share = since / HASHI_RULE.lock;
    const drop = clamp((share - 0.84) / 0.16, 0, 1);
    return mix(mix(HOVER, POISED, ease(share / 0.6)), 0.5, drop * drop);
  }
  if (hashi === "snap") return 0.5;
  return hashi === "lift" ? mix(0.5, AWAY, (since / HASHI_RULE.lift) ** 2.1) : AWAY;
}

function clicked(since: number): number {
  const beat = (since / CLICK) % 1;
  return beat < 0.26 ? Math.sin((beat / 0.26) * Math.PI) : 0;
}

function parted({ hashi, hashiSince }: FlowState): number {
  const since = hashiSince / TICKS;
  if (hashi === "seek") return 3.1 - clicked(since) * 2.2;
  if (hashi === "lock") return mix(3.1, HASHI_RULE.size * 2 - 0.6, ease(since / 0.4));
  return hashi === "away" ? 3 : SHUT;
}

export class Hashi {
  readonly root = new Group();
  readonly #sticks: readonly Mesh[];
  readonly #turn: () => number;
  #high = AWAY;
  #open = 3;
  #x = 0;
  #z = 0;
  readonly #lean = new Vector3();

  constructor(turn: () => number) {
    this.#turn = turn;
    const shape = stick();
    this.#sticks = [0, 1].map(() => new Mesh(shape, coated(0.2)));
    this.root.add(...this.#sticks);
    this.root.visible = false;
  }

  get tip(): { x: number; y: number; z: number } {
    return { x: this.#x, y: this.#high, z: this.#z };
  }

  get shades(): Shade[] {
    const low = clamp(1 - this.#high / 34, 0, 1);
    if (!this.root.visible || low === 0) return [];
    const turn = this.#turn();
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    return this.#sticks.map(({ position, quaternion }) => {
      const { x: dx, z: dz } = this.#lean.copy(ALONG).applyQuaternion(quaternion);
      const x = this.#x + position.x * cos - position.z * sin;
      const z = this.#z + position.x * sin + position.z * cos;
      return {
        x,
        z,
        toX: x + (dx * cos - dz * sin) * LONG,
        toZ: z + (dx * sin + dz * cos) * LONG,
        wide: 1.5 + this.#high * 0.07,
        dark: low * 0.62,
      };
    });
  }

  renew(): void {
    this.#high = AWAY;
    this.#open = 3;
    this.root.visible = false;
  }

  draw(flow: FlowState, secs: number): void {
    const since = flow.hashiSince / TICKS;
    const away = flow.hashi === "away";
    if (!this.root.visible && !away) {
      this.#x = flow.hashiX;
      this.#z = flow.hashiZ;
      this.#high = AWAY;
    }
    const rate = away ? 3 : flow.hashi === "seek" ? 14 : 70;
    this.#high = chase(this.#high, hoisted(flow), rate, secs);
    this.#open = chase(this.#open, parted(flow), flow.hashi === "snap" ? 60 : 24, secs);
    if (!away) {
      this.#x = chase(this.#x, flow.hashiX, 14, secs);
      this.#z = chase(this.#z, flow.hashiZ, 14, secs);
    }
    this.root.visible = !away || this.#high < AWAY - 4;
    const shiver = flow.hashi === "lock" ? 0.1 : flow.hashi === "snap" ? 0.24 : 0;
    this.root.position.set(this.#x + Math.sin(since * 88) * shiver, this.#high, this.#z);
    this.root.rotation.y = -this.#turn();
    this.#sticks.forEach((mesh, at) => {
      const way = at === 0 ? -1 : 1;
      const off = way * this.#open * 0.5;
      mesh.position.set(off * ASIDE[0], 0, off * ASIDE[1]);
      const splay = way * (0.1 - this.#open * 0.006);
      this.#lean.copy(REACH).addScaledVector(SPREAD, splay).normalize();
      mesh.quaternion.setFromUnitVectors(ALONG, this.#lean);
    });
  }
}

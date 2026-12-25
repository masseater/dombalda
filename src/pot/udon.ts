import { Group, Mesh } from "three/webgpu";
import { clamp, ease, mix, TAU } from "#/math.ts";
import { coated } from "#/gloss/index.ts";
import { geometryOf, graded, joined, strand } from "#/mold/index.ts";
import type { Cast, Coat, Point } from "#/mold/index.ts";
import { diceOf } from "#/rules/index.ts";

const THICK = 0.36;
const HIGH = 70;
const SPREAD = 1.7;
const BENDS = [0.72, 1.37, 1.97, 3.86, 4.51, 5.11] as const;
const RATE = 12;

const noodle = (v: number): Coat => graded(0xefe2c4, 0xfffaf0, 0.5 + Math.sin(v * 90) * 0.35, 1.5);

const cord = (points: readonly Point[], fine = 4) =>
  strand(
    points,
    (_, angle) => THICK * (0.86 + Math.abs(Math.cos(angle * 2)) * 0.2),
    (_, v) => noodle(v),
    8,
    points.length * fine,
  );

function nest(): Cast {
  const dice = diceOf(61);
  return joined(
    Array.from({ length: 22 }, (_, at) => {
      const phase = dice.next() * TAU;
      const [cx, cz] = [dice.between(-1.3, 1.3), dice.between(-1.3, 1.3)];
      const wide = dice.between(1.6, 5.2);
      const high = dice.between(0, 4.2) * (1.1 - wide / 7);
      const loops = dice.between(1.1, 1.9);
      return cord(
        Array.from({ length: 22 }, (__, step): Point => {
          const v = step / 21;
          const turn = phase + v * TAU * loops * (at % 2 ? 1 : -1);
          const far = wide * (0.85 + Math.sin(v * 9 + at) * 0.18);
          return [
            cx + Math.cos(turn) * far,
            high + Math.sin(v * 13 + phase) * 0.7,
            cz + Math.sin(turn) * far * 0.9,
          ];
        }),
        3,
      );
    }),
  );
}

function drift(seed: number): Cast {
  const dice = diceOf(seed);
  return joined(
    Array.from({ length: 7 }, (_, at) => {
      const lane = 45 + at * 1.25 + dice.between(-0.4, 0.4);
      const long = dice.between(0.34, 0.56);
      const from = dice.between(-0.36, 0.36 - long);
      const [slow, quick] = [dice.next() * TAU, dice.next() * TAU];
      const curl = at % 3 === 0 ? dice.between(2.4, 3.6) : 0;
      return cord(
        Array.from({ length: 20 }, (__, step): Point => {
          const v = step / 19;
          const end = clamp((v - 0.74) / 0.26, 0, 1);
          const turn = from + v * long - end * end * curl * 0.018;
          const far =
            lane +
            Math.sin(v * 7 + slow) * 0.9 +
            Math.sin(v * 17 + quick) * 0.3 -
            Math.sin(end * 2.6) * curl;
          return [
            Math.cos(turn) * Math.min(far, 54.6),
            -0.02 + Math.sin(v * 15 + quick) * 0.13 + (at % 2) * 0.1,
            Math.sin(turn) * Math.min(far, 54.6),
          ];
        }),
        4,
      );
    }),
  );
}

export class Udon {
  readonly root = new Group();
  readonly #nest: Mesh;
  readonly #drifts: Mesh[];
  #age = -1;

  constructor() {
    const material = coated();
    this.#nest = new Mesh(geometryOf(nest()), material);
    const casts = [drift(83), drift(84)].map(geometryOf);
    this.#drifts = BENDS.map((bend, at) => {
      const mesh = new Mesh(casts[at % 2], material);
      mesh.rotation.y = -bend;
      return mesh;
    });
    this.root.add(this.#nest, ...this.#drifts);
    this.root.visible = false;
  }

  renew(): void {
    this.#age = -1;
    this.root.visible = false;
  }

  draw(secs: number, since: number, falls: number): void {
    this.#age = this.#age < 0 ? (since > 1 ? 99 : 0) : this.#age + secs;
    this.root.visible = true;
    const age = Math.floor(this.#age * RATE) / RATE;
    const sunk = clamp((age - falls) / 1.1, 0, 1);
    this.#nest.visible = sunk < 1;
    this.#nest.position.y = mix(HIGH, 0, Math.min(1, (this.#age / falls) ** 2)) - ease(sunk) * 5;
    this.#nest.rotation.y = this.#age * 1.8;
    this.#nest.scale.set(1.25 + sunk * 1.3, 1.25 - sunk * 0.7, 1.25 + sunk * 1.3);
    const out = 1 - (1 - clamp((age - falls - 0.1) / SPREAD, 0, 1)) ** 3;
    this.#drifts.forEach((mesh, at) => {
      mesh.visible = out > 0;
      const share = mix(0.74, 1, out);
      mesh.scale.set(share, 1, share);
      mesh.position.y = Math.sin(this.#age * 1.7 + at * 2) * 0.05 - (1 - ease(out * 1.6)) * 0.9;
      mesh.rotation.y = -BENDS[at]! - (1 - out) * 0.9 + Math.sin(this.#age * 0.23 + at) * 0.02;
    });
  }
}

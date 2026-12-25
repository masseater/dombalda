import type { Object3D } from "three/webgpu";
import { Flock, Stance } from "#/flock/index.ts";
import { clamp } from "#/math.ts";
import { cotton, joined, placed, plain, tube } from "#/mold/index.ts";
import type { Cast } from "#/mold/index.ts";
import { AKA } from "#/rules/index.ts";

const AFAR = { appear: 280, vanish: 262 };
const RATE = { rise: 12, fall: 24, turn: 7 };
const STEPS = [0, 0.34, 0.82, 1.12, 1] as const;
const LAG = 2;
const TURN = 0.3;

const TUFTS = [
  [7.4, 1.9],
  [9.6, 3],
  [12.6, 4],
  [16, 4.3],
  [19.3, 3.7],
  [22.2, 3],
  [24.8, 2.3],
  [27, 1.6],
  [28.8, 0.9],
] as const;

const WISPS = [
  { x: -25, z: 7, size: 0.86, turn: 0.4 },
  { x: 1, z: -9, size: 1.06, turn: 2.5 },
  { x: 26, z: 4, size: 0.9, turn: 4.3 },
  { x: -11, z: 22, size: 0.46, turn: 5.2 },
  { x: 13, z: -27, size: 0.5, turn: 1.3 },
] as const;

function wisp(): Cast {
  const lumps = [2, 9, 23].map((seed) => cotton(1, seed));
  const wire = tube(
    (v) => [0, v * 28, 0],
    () => 0.17,
    () => plain(0x8d918f, 1.4),
    5,
    2,
  );
  return joined([
    wire,
    ...TUFTS.map(([y, radius], at) => {
      const sway = 2.8 - at * 0.1;
      return placed(lumps[at % lumps.length]!, {
        at: [Math.cos(y * 0.3) * sway, y, Math.sin(y * 0.3) * sway],
        turn: [0, at * 1.7, 0.24],
        size: [radius * 0.94, radius * 1.42, radius * 0.94],
      });
    }),
  ]);
}

export class Steam {
  readonly #flock = new Flock(wisp(), WISPS.length);
  readonly #stance = new Stance();
  #risen = 0;
  #afar = false;

  get root(): Object3D {
    return this.#flock.mesh;
  }

  draw(far: number, clock: number, secs: number): void {
    this.#afar = far > (this.#afar ? AFAR.vanish : AFAR.appear);
    const last = STEPS.length - 1 + (WISPS.length - 1) * LAG;
    this.#risen = clamp(this.#risen + secs * (this.#afar ? RATE.rise : -RATE.fall), 0, last);
    this.#flock.begin();
    for (const [at, { x, z, size, turn }] of WISPS.entries()) {
      const step = clamp(Math.floor(this.#risen) - at * LAG, 0, STEPS.length - 1);
      if (step === 0) continue;
      const spin = turn + Math.floor(clock * RATE.turn + at * 0.4) * TURN;
      const { matrix } = this.#stance
        .at(x, 0, z)
        .turn(spin)
        .size(size * STEPS[step]!);
      this.#flock.add(matrix, AKA);
    }
    this.#flock.end();
  }
}

import { Flock, Stance } from "#/flock/index.ts";
import type { Cast } from "#/mold/index.ts";
import type { Camp } from "#/rules/index.ts";

export interface Play {
  x: number;
  z: number;
  face: number;
  size: number;
  side: Camp;
  prime: boolean;
  done: number;
  age: number;
  step: number;
  left: number;
  seed: number;
}

export interface Look {
  age?: number;
  y?: number;
  size?: number;
  high?: number;
  turn?: number;
  done?: number;
  loop?: boolean;
}

export class Prop {
  readonly flocks: readonly Flock[];
  readonly secs: number;
  readonly #rate: number;
  readonly #stance = new Stance();

  constructor(most: number, rate: number, casts: readonly Cast[]) {
    this.flocks = casts.map((cast) => new Flock(cast, most));
    this.secs = casts.length / rate;
    this.#rate = rate;
  }

  at(age: number, loop = false): Flock | undefined {
    const step = Math.floor(age * this.#rate + 0.001);
    if (step < 0 || (!loop && step >= this.flocks.length)) return undefined;
    return this.flocks[step % this.flocks.length];
  }

  put(play: Play, look: Look = {}): void {
    const { age = play.age, y = 0, size = play.size, high = size, turn = 0, loop, done } = look;
    this.#stance.at(play.x, y, play.z).turn(-play.face - turn);
    this.at(age, loop)?.add(this.#stance.size(size, high, size).matrix, play.side, done ?? 0);
  }
}

export function held(age: number, rate = 12): number {
  return Math.floor(age * rate) / rate;
}

import { Flock, Stance } from "#/flock/index.ts";
import type { Camp } from "#/rules/index.ts";
import type { Recipe } from "./sculpts.ts";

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
  readonly secs: number;
  readonly #most: number;
  readonly #rate: number;
  readonly #recipes: readonly Recipe[];
  readonly #flocks: Flock[] = [];
  readonly #stance = new Stance();

  constructor(most: number, rate: number, recipes: readonly Recipe[]) {
    this.#most = most;
    this.#rate = rate;
    this.#recipes = recipes;
    this.secs = recipes.length / rate;
  }

  get whole(): boolean {
    return this.#flocks.length === this.#recipes.length;
  }

  grow(): Flock {
    const flock = new Flock(this.#recipes[this.#flocks.length]!(), this.#most);
    this.#flocks.push(flock);
    return flock;
  }

  begin(): void {
    for (const flock of this.#flocks) flock.begin();
  }

  end(): void {
    for (const flock of this.#flocks) flock.end();
  }

  at(age: number, loop = false): Flock | undefined {
    const step = Math.floor(age * this.#rate + 0.001);
    const count = this.#recipes.length;
    if (step < 0 || (!loop && step >= count)) return undefined;
    return this.#flocks[step % count];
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

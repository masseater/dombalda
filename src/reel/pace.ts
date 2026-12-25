import { mix } from "#/math.ts";
import { TICKS } from "#/rules/index.ts";

export interface Gear {
  at: number;
  speed: number;
}

export interface Landing {
  tick: number;
  at: number;
}

export class Pace {
  readonly #gears: readonly Gear[];

  constructor(gears: readonly Gear[] = [{ at: 0, speed: 1 }]) {
    this.#gears = gears;
  }

  speed(at: number): number {
    const next = this.#gears.findIndex((gear) => gear.at > at);
    if (next < 0) return this.#gears.at(-1)!.speed;
    if (next === 0) return this.#gears[0]!.speed;
    const [from, to] = [this.#gears[next - 1]!, this.#gears[next]!];
    return mix(from.speed, to.speed, (at - from.at) / (to.at - from.at));
  }

  run(from: number, until: number): number {
    const turns = this.#gears.map(({ at }) => at).filter((at) => at > from && at < until);
    const stops = [from, ...turns, until];
    let passed = 0;
    for (const [index, stop] of stops.slice(1).entries()) {
      const start = stops[index]!;
      passed += (stop - start) * this.speed((start + stop) / 2);
    }
    return passed;
  }

  opening(from: number, { tick, at }: Landing): number {
    return tick - this.run(from, at) * TICKS;
  }
}

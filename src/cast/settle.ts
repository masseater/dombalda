import { wrapTurn } from "#/math.ts";

export class Settle<T extends Record<string, number>> {
  readonly #half: number;
  readonly #turns: ReadonlySet<string>;
  readonly #last = new Map<string, number>();
  readonly #gap = new Map<string, number>();
  #scene: unknown;

  constructor(half: number, turns: readonly (keyof T & string)[] = []) {
    this.#half = half;
    this.#turns = new Set(turns);
  }

  reset(): void {
    this.#last.clear();
    this.#gap.clear();
  }

  into(pose: T, scene: unknown, secs: number, half = this.#half): T {
    const cut = scene !== this.#scene;
    this.#scene = scene;
    const fade = 0.5 ** (secs / half);
    for (const key in pose) {
      const goal: number = pose[key]!;
      const last = this.#last.get(key);
      let gap = (this.#gap.get(key) ?? 0) * fade;
      if (cut && last !== undefined) gap = last - goal;
      if (cut && this.#turns.has(key)) gap = wrapTurn(gap);
      this.#gap.set(key, gap);
      this.#last.set(key, goal + gap);
      (pose as Record<string, number>)[key] = goal + gap;
    }
    return pose;
  }
}

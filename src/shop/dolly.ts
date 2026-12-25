import { ease, mix } from "#/math.ts";
import type { Shot } from "#/stage/index.ts";

export const calm = matchMedia("(prefers-reduced-motion: reduce)");

function between(from: Shot, to: Shot, share: number): Shot {
  const along = (key: Exclude<keyof Shot, "far">) => mix(from[key] ?? 0, to[key] ?? 0, share);
  return {
    x: along("x"),
    y: along("y"),
    z: along("z"),
    far: from.far * (to.far / from.far) ** share,
    pitch: along("pitch"),
    turn: along("turn"),
    fov: along("fov"),
    right: along("right"),
    up: along("up"),
  };
}

export class Dolly {
  #from: Shot | undefined;
  #last: Shot | undefined;
  #spent = 0;
  #span = 1;

  cut(): void {
    this.#from = this.#last = undefined;
  }

  leave(span: number): void {
    this.#from = calm.matches ? undefined : this.#last;
    this.#spent = 0;
    this.#span = span;
  }

  toward(goal: Shot, secs: number): Shot {
    this.#spent += secs;
    const share = ease(this.#spent / this.#span);
    if (share >= 1) this.#from = undefined;
    this.#last = this.#from ? between(this.#from, goal, share) : goal;
    return this.#last;
  }
}

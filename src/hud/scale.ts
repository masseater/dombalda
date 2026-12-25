import { MASS, segmentsOf } from "#/rules/index.ts";
import type { HeroState } from "#/rules/index.ts";
import { make, mark, sevens, tons, write } from "#/signs/index.ts";

export class Scale {
  readonly root = make("div", "scale");
  readonly #digits = make("div", "digits");
  readonly #cap = make("small", "cap");
  readonly #cells = Array.from({ length: MASS.segments }, () => make("i", "cell"));
  #shown = "";

  constructor() {
    const row = make("div", "reading", this.#digits, make("b", "unit", "t"));
    const cells = make("div", "cells", ...this.#cells, make("i", "line"));
    this.root.append(make("small", "name", "重さ"), this.#cap, row, cells);
  }

  show({ mass, cap, out }: HeroState): void {
    const text = out > 0 ? "0" : Math.round(mass).toString();
    if (text !== this.#shown) {
      this.#shown = text;
      this.#digits.innerHTML = sevens(text.padStart(4, " "));
    }
    write(this.#cap, "上限 " + tons(cap));
    const lit = segmentsOf(mass, cap);
    this.#cells.forEach((cell, at) => {
      mark(cell, "on", at < lit);
    });
    mark(this.root, "ripe", mass >= cap * MASS.ult);
    mark(this.root, "low", mass < cap * 0.25);
  }
}

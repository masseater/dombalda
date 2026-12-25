import { kitOf } from "#/heroes/index.ts";
import { MASS, segmentsOf } from "#/rules/index.ts";
import type { HeroState } from "#/rules/index.ts";
import { make, mark, tons, wear, write } from "#/signs/index.ts";

export interface Placed {
  x: number;
  y: number;
  far: number;
}

interface Plate {
  root: HTMLElement;
  mass: HTMLElement;
  cells: HTMLElement[];
}

const FARTHEST = 420;

export class Plates {
  readonly root = make("div", "plates");
  readonly #plates = new Map<number, Plate>();

  #plate(hero: HeroState): Plate {
    const kept = this.#plates.get(hero.id);
    if (kept) return kept;
    const mass = make("b", "mass");
    const cells = Array.from({ length: MASS.segments }, () => make("i", ""));
    const root = make(
      "div",
      "plate",
      make("span", "", kitOf(hero.hero).name),
      mass,
      make("div", "cells", ...cells),
    );
    const plate = { root, mass, cells };
    this.#plates.set(hero.id, plate);
    this.root.append(root);
    return plate;
  }

  show(
    heroes: readonly HeroState[],
    you: number,
    placed: (id: number) => Placed | undefined,
  ): void {
    const own = heroes[you]?.side;
    for (const hero of heroes) {
      if (hero.id === you) continue;
      const { root, mass, cells } = this.#plate(hero);
      const at = hero.out > 0 ? undefined : placed(hero.id);
      mark(root, "shown", at !== undefined && at.far < FARTHEST);
      if (!at) continue;
      mark(root, "foe", hero.side !== own);
      mark(root, "ripe", hero.mass >= hero.cap * MASS.ult);
      write(mass, tons(hero.mass) + "t");
      const lit = segmentsOf(hero.mass, hero.cap);
      cells.forEach((cell, n) => {
        mark(cell, "on", n < lit);
      });
      const size = Math.max(0.62, Math.min(1, 130 / at.far));
      wear(
        root,
        "transform",
        `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) scale(${size.toFixed(2)})`,
      );
    }
  }
}

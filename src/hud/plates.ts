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
  rise: number;
}

interface Spot extends Placed {
  hero: HeroState;
  plate: Plate;
  size: number;
}

const FARTHEST = 420;
const GAP = 1.08;
const SETTLES = 9;

export class Plates {
  readonly root = make("div", "plates");
  readonly #plates = new Map<number, Plate>();
  #span: readonly [wide: number, high: number] = [0, 0];

  constructor() {
    addEventListener("resize", () => {
      this.#span = [0, 0];
    });
  }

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
    const plate = { root, mass, cells, rise: 0 };
    this.#plates.set(hero.id, plate);
    this.root.append(root);
    return plate;
  }

  #clash(spots: readonly Spot[], { x, y, size }: Spot, rise: number): Spot | undefined {
    const [wide, high] = this.#span;
    return spots.find(
      (other) =>
        Math.abs(other.x - x) < ((other.size + size) / 2) * wide * GAP &&
        Math.abs(other.y - other.plate.rise - (y - rise)) < size * high * GAP,
    );
  }

  #stack(spots: readonly Spot[], secs: number): void {
    const [, high] = this.#span;
    const ease = 1 - Math.exp(-SETTLES * secs);
    const set: Spot[] = [];
    for (const spot of spots.toSorted((a, b) => a.far - b.far)) {
      let rise = 0;
      for (let tries = 0; tries < spots.length; tries++) {
        const other = this.#clash(set, spot, rise);
        if (!other) break;
        rise = spot.y - other.y + other.plate.rise + spot.size * high * GAP;
      }
      spot.plate.rise += (rise - spot.plate.rise) * ease;
      set.push(spot);
    }
  }

  #write({ hero, plate: { mass, cells } }: Spot): void {
    write(mass, tons(hero.mass) + "t");
    const lit = segmentsOf(hero.mass, hero.cap);
    cells.forEach((cell, n) => {
      mark(cell, "on", n < lit);
    });
  }

  show(
    heroes: readonly HeroState[],
    you: number,
    placed: (id: number) => Placed | undefined,
    secs: number,
  ): void {
    const own = heroes[you]?.side;
    const spots: Spot[] = [];
    for (const hero of heroes) {
      if (hero.id === you) continue;
      const plate = this.#plate(hero);
      const at = hero.out > 0 ? undefined : placed(hero.id);
      const seen = at !== undefined && at.far < FARTHEST;
      mark(plate.root, "shown", seen);
      mark(plate.root, "foe", hero.side !== own);
      mark(plate.root, "ripe", hero.mass >= hero.cap * MASS.ult);
      if (!seen) continue;
      const size = (hero.side === own ? 0.8 : 1) * Math.max(0.62, Math.min(1, 130 / at.far));
      spots.push({ ...at, hero, plate, size });
    }
    const [first] = spots;
    if (first && this.#span[0] === 0) {
      const { offsetWidth, offsetHeight } = first.plate.root;
      this.#span = [offsetWidth, offsetHeight];
    }
    this.#stack(spots, secs);
    for (const spot of spots) {
      this.#write(spot);
      const { x, y, size, plate } = spot;
      const top = (y - plate.rise).toFixed(1);
      wear(
        plate.root,
        "transform",
        `translate(${x.toFixed(1)}px, ${top}px) scale(${size.toFixed(2)})`,
      );
    }
  }
}

import type { Vector3 } from "three/webgpu";
import type { Effects } from "#/effects/index.ts";
import type { Dice } from "#/rules/index.ts";
import { flung, posed, rolled } from "./rolling.ts";
import type { Rolling } from "./rolling.ts";
import { beat } from "./truck.ts";
import type { Truck } from "./truck.ts";

const LASTS = 7.5;
const SINKS = 1.6;
const BURNS = 3.6;

interface Wreck extends Rolling {
  truck: Truck;
  flat: boolean;
  puffed: number;
}

export class Wrecks {
  readonly #effects: Effects;
  readonly #dice: Dice;
  readonly #done: (truck: Truck) => void;
  readonly #settle: (truck: Truck) => void;
  #each: Wreck[] = [];

  constructor(
    effects: Effects,
    dice: Dice,
    settle: (truck: Truck) => void,
    done: (truck: Truck) => void,
  ) {
    this.#effects = effects;
    this.#dice = dice;
    this.#settle = settle;
    this.#done = done;
  }

  blast({ x, z }: Vector3): void {
    const effects = this.#effects;
    effects.fire({ x, y: 2.4, z, size: 5, secs: 1 });
    effects.sparks({ x, y: 2, z, dirY: 0.8, spread: 1.2, speed: 34, count: 20, size: 1.1 });
    effects.rubble({ x, y: 2, z, dirY: 0.9, spread: 1, speed: 20, count: 7, size: 0.7 });
    effects.scar({ x, z, size: 6, kind: "scorch" });
    effects.thud(x, z, 1.4);
  }

  add(truck: Truck, flat: boolean): void {
    const dice = this.#dice;
    const way = dice.next() < 0.5 ? -1 : 1;
    const go = { x: dice.between(-4, 4), y: dice.between(13, 17), z: dice.between(-4, 4) };
    const thrown = flung(go, way * dice.between(2.2, 3.6), dice.between(-1.2, 1.2));
    const still = flung({ x: 0, y: 0, z: 0 }, 0, 0);
    this.#each.push({ ...(flat ? still : thrown), truck, flat, landed: flat, puffed: 0.2 });
  }

  step(secs: number): void {
    this.#each = this.#each.filter((wreck) => {
      wreck.age += secs;
      if (!wreck.flat && rolled(wreck, wreck.truck, secs)) this.#slammed(wreck);
      this.#pose(wreck);
      this.#smoulder(wreck);
      if (wreck.age < LASTS) return true;
      this.#done(wreck.truck);
      return false;
    });
  }

  #slammed(wreck: Wreck): void {
    const { x, z } = wreck.truck.at;
    this.#effects.thud(x, z, 1.5);
    this.#effects.puff({ x, y: 3.8, z, size: 6, tone: "earth" });
    this.#effects.sparks({ x, y: 0.6, z, dirY: 0.6, spread: 1.4, speed: 24, count: 14, size: 1 });
  }

  #pose(wreck: Wreck): void {
    const { truck, age } = wreck;
    posed(wreck, truck, beat(LASTS - SINKS, LASTS, age) * 5.5, truck.body);
    this.#settle(truck);
  }

  #smoulder(wreck: Wreck): void {
    if (wreck.age < wreck.puffed || !wreck.landed || wreck.age > LASTS - SINKS) return;
    const dice = this.#dice;
    const { at } = wreck.truck;
    const burning = wreck.age < BURNS;
    wreck.puffed = wreck.age + (burning ? 0.42 : 0.6);
    const [x, z] = [at.x + dice.between(-2, 2), at.z + dice.between(-1.4, 1.4)];
    if (burning) this.#effects.fire({ x, y: 2.9, z, size: dice.between(1.4, 2), secs: 0.55 });
    this.#effects.puff({ x, y: 4, z, size: 2.6, driftY: 7, driftX: 1.5, secs: 2.2, tone: "smoke" });
  }
}

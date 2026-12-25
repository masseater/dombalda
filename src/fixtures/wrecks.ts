import { Euler, Matrix4 } from "three/webgpu";
import type { Vector3 } from "three/webgpu";
import type { Effects } from "#/effects/index.ts";
import type { Dice } from "#/rules/index.ts";
import { beat } from "./truck.ts";
import type { Truck } from "./truck.ts";
import { HEAVY } from "./truss.ts";

const LASTS = 7.5;
const SINKS = 1.6;
const BURNS = 3.6;
const HEART = 1.5;

interface Wreck {
  truck: Truck;
  go: { x: number; y: number; z: number };
  roll: number;
  rolls: number;
  yaws: number;
  flat: boolean;
  landed: boolean;
  age: number;
  puffed: number;
}

export class Wrecks {
  readonly #effects: Effects;
  readonly #dice: Dice;
  readonly #done: (truck: Truck) => void;
  readonly #settle: (truck: Truck) => void;
  readonly #turn = new Euler();
  readonly #put = new Matrix4();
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
    this.#each.push({
      truck,
      go: flat
        ? { x: 0, y: 0, z: 0 }
        : { x: dice.between(-4, 4), y: dice.between(13, 17), z: dice.between(-4, 4) },
      roll: 0,
      rolls: flat ? 0 : way * dice.between(2.2, 3.6),
      yaws: flat ? 0 : dice.between(-1.2, 1.2),
      flat,
      landed: flat,
      age: 0,
      puffed: 0.2,
    });
  }

  step(secs: number): void {
    this.#each = this.#each.filter((wreck) => {
      wreck.age += secs;
      if (!wreck.flat) this.#tumble(wreck, secs);
      this.#pose(wreck);
      this.#smoulder(wreck);
      if (wreck.age < LASTS) return true;
      this.#done(wreck.truck);
      return false;
    });
  }

  #tumble(wreck: Wreck, secs: number): void {
    const { go, truck } = wreck;
    const { at, size } = truck;
    go.y -= HEAVY * secs;
    at.x += go.x * secs;
    at.y += go.y * secs;
    at.z += go.z * secs;
    wreck.roll += wreck.rolls * secs;
    truck.face += wreck.yaws * secs;
    const [c, s] = [Math.cos(wreck.roll), Math.sin(wreck.roll)];
    const low = Math.max(0, -c) * size.roof + Math.abs(s) * size.half;
    if (at.y > low) return;
    at.y = low;
    wreck.landed ||= wreck.age > 0.3;
    const slope = (c < 0 ? s * size.roof : 0) + Math.sign(s) * c * size.half - s * HEART;
    wreck.rolls -= slope * HEAVY * 0.16 * secs;
    const drag = Math.exp(-secs * 5);
    wreck.rolls *= Math.exp(-secs * 3.4);
    wreck.yaws *= drag;
    go.x *= drag;
    go.z *= drag;
    if (go.y < -5) this.#slammed(wreck);
    go.y = go.y < -5 ? -go.y * 0.2 : 0;
  }

  #slammed(wreck: Wreck): void {
    const { x, z } = wreck.truck.at;
    this.#effects.thud(x, z, 1.5);
    this.#effects.puff({ x, y: 3.8, z, size: 6, tone: "earth" });
    this.#effects.sparks({ x, y: 0.6, z, dirY: 0.6, spread: 1.4, speed: 24, count: 14, size: 1 });
  }

  #pose({ truck, roll, age }: Wreck): void {
    const { at, face } = truck;
    const sunk = beat(LASTS - SINKS, LASTS, age) * 5.5;
    truck.body.makeRotationFromEuler(this.#turn.set(roll, -face, 0, "YXZ"));
    truck.body.premultiply(this.#put.makeTranslation(at.x, at.y - sunk, at.z));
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

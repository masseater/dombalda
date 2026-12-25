import { Vector3 } from "three/webgpu";
import type { Fleet } from "#/cast/index.ts";
import type { Effects } from "#/effects/index.ts";
import type { Dice } from "#/rules/index.ts";
import { Jointed, Z } from "./jointed.ts";
import type { Muck } from "./muck.ts";
import { beat } from "./truck.ts";
import type { Truck } from "./truck.ts";

const TIPPED = 0.92;
const LUMPS = 15;
const FLUNG = 34;

export class Dumper {
  readonly #body: Jointed;
  readonly #effects: Effects;
  readonly #muck: Muck;
  readonly #dice: Dice;
  readonly #from = new Vector3();
  readonly #to = new Vector3();

  constructor(fleet: Fleet, effects: Effects, muck: Muck, dice: Dice) {
    this.#body = new Jointed(fleet);
    this.#effects = effects;
    this.#muck = muck;
    this.#dice = dice;
  }

  place(truck: Truck): void {
    const { row, body, ground, swung, steer, rolled } = truck;
    const put = this.#body;
    put.root(row, body);
    for (const name of ["frontR", "frontL"]) put.wheel(row, name, ground, steer, rolled);
    for (const name of ["rearR", "rearL"]) put.wheel(row, name, ground, 0, rolled);
    const drop = beat(0.36, 0.72, swung);
    const thunk =
      swung > 0.72 ? Math.sin((swung - 0.72) * 34) * 0.05 * Math.exp((0.72 - swung) * 9) : 0;
    const up = beat(0.03, 0.2, swung) * (1 - drop) + Math.max(0, thunk);
    const bed = put.turn(row, "bed", body, Z, up * TIPPED);
    const left = swung < 0.15 ? 1 : Math.max(0.04, beat(0.74, 0.98, swung));
    put.swell(row, "load", bed, 0.7 + left * 0.3, left);
    if (truck.thrown || swung < 0.13) return;
    truck.thrown = true;
    this.#throw(truck);
  }

  wreck(truck: Truck): void {
    this.#body.rest(truck.row, truck.body);
    this.#body.swell(truck.row, "load", truck.body, 0.7, 0.02);
  }

  #throw({ at, face, aim }: Truck): void {
    const dice = this.#dice;
    const [c, s] = [-Math.cos(face), -Math.sin(face)];
    const goal = new Vector3(at.x + c * 14, 0.5, at.z + s * 14);
    if (aim && aim.distanceTo(at) < FLUNG) goal.copy(aim);
    for (let n = 0; n < LUMPS; n++) {
      const [along, aside] = [dice.between(2.4, 4.8), dice.between(-1.6, 1.6)];
      this.#from.set(
        at.x + c * along - s * aside,
        dice.between(3.2, 4.6),
        at.z + s * along + c * aside,
      );
      this.#to.copy(goal);
      this.#to.x += dice.between(-3.4, 3.4);
      this.#to.z += dice.between(-3.4, 3.4);
      this.#to.y = Math.max(0.4, goal.y * dice.between(0.3, 1.4));
      const secs = dice.between(0.4, 0.72);
      this.#muck.throw(this.#from, this.#to, secs, dice.between(0.28, 0.9), "earth");
    }
    const [driftX, driftZ] = [c * 14, s * 14];
    const [x, z] = [at.x + c * 6, at.z + s * 6];
    this.#effects.puff({ x, y: 3.9, z, size: 6, tone: "earth", driftX, driftZ, driftY: 4 });
  }
}

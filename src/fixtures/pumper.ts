import { Vector3 } from "three/webgpu";
import type { Matrix4 } from "three/webgpu";
import type { Fleet } from "#/cast/index.ts";
import type { Effects } from "#/effects/index.ts";
import { clamp, wrapTurn } from "#/math.ts";
import type { Dice } from "#/rules/index.ts";
import { Jointed, Y, Z } from "./jointed.ts";
import type { Muck } from "./muck.ts";
import type { Stream } from "./stream.ts";
import { beat } from "./truck.ts";
import type { Truck } from "./truck.ts";

const BOOMS = [
  { name: "boom1", stowed: Math.PI, far: 1.24, near: 1.56 },
  { name: "boom2", stowed: 0, far: 0.58, near: 0.96 },
  { name: "boom3", stowed: Math.PI, far: -0.08, near: -0.62 },
  { name: "boom4", stowed: 0, far: -0.66, near: -1.24 },
] as const;
const LEGS = [
  { name: "legFR", way: 1 },
  { name: "legFL", way: -1 },
  { name: "legBR", way: 1 },
  { name: "legBL", way: -1 },
] as const;
const STEERS = ["steer0R", "steer0L", "steer1R", "steer1L"] as const;
const LONG = 1;
const PACE = 44;
const SPLASH = 15;
const TUCKED = -Math.PI / 2;

export class Pumper {
  readonly #body: Jointed;
  readonly #effects: Effects;
  readonly #muck: Muck;
  readonly #stream: Stream;
  readonly #dice: Dice;
  readonly #from = new Vector3();
  readonly #to = new Vector3();

  constructor(fleet: Fleet, effects: Effects, muck: Muck, stream: Stream, dice: Dice) {
    this.#body = new Jointed(fleet);
    this.#effects = effects;
    this.#muck = muck;
    this.#stream = stream;
    this.#dice = dice;
  }

  place(truck: Truck, secs: number): void {
    const { row, body, ground, steer, rolled, aim, swung, at, face } = truck;
    const put = this.#body;
    put.root(row, body);
    for (const name of STEERS) put.wheel(row, name, ground, steer, rolled);
    for (const name of ["drive0", "drive1"]) put.wheel(row, name, ground, 0, rolled);
    const goal = !aim ? 0 : truck.still > 0 ? 1 : 0.3;
    truck.open += clamp(goal - truck.open, -secs * 0.8, secs * 1.9);
    const { open } = truck;
    const [dx, dz] = aim ? [aim.x - at.x, aim.z - at.z] : [Math.cos(face), Math.sin(face)];
    const want = wrapTurn(Math.atan2(dz, dx) - face) * beat(0.16, 0.36, open);
    truck.slew += clamp(wrapTurn(want - truck.slew), -2.8 * secs, 2.8 * secs);
    const throb = swung < LONG ? Math.sin(swung * 36) * 0.014 * (1 - swung / LONG) : 0;
    const close = clamp((36 - Math.hypot(dx, dz)) / 22, 0, 1);
    let parent = put.turn(row, "slew", body, Y, -truck.slew);
    let past = 0;
    BOOMS.forEach(({ name, stowed, far, near }, n) => {
      const goalTurn = far + (near - far) * close + throb * (n + 1) - stowed;
      const now = goalTurn * beat(n * 0.1, 0.64 + n * 0.12, open);
      parent = put.turn(row, name, parent, Z, now - past);
      past = now;
    });
    const loose = beat(0.3, 0.8, open);
    const thrust = beat(0, 0.14, swung) * (1 - beat(LONG, LONG + 0.3, swung)) * 0.75;
    const hang = (thrust - past) * loose + TUCKED * (1 - loose) + throb * 5;
    put.turn(row, "hose", parent, Z, hang);
    this.#stand(row, body, beat(0.25, 0.75, open) * (truck.still > 0 ? 1 : 0));
    if (aim && open > 0.6) this.#spray(truck, aim, secs);
  }

  wreck(truck: Truck): void {
    this.#body.rest(truck.row, truck.body);
    this.#body.turn(truck.row, "hose", truck.body, Z, TUCKED);
  }

  #stand(row: number, body: Matrix4, out: number): void {
    for (const { name, way } of LEGS) {
      const leg = this.#body.slide(row, name, body, 0, way * out * 1.25);
      this.#body.slide(row, `${name}foot`, leg, -out * 0.8, 0);
    }
  }

  #spray(truck: Truck, aim: Vector3, secs: number): void {
    const { mark, swung } = truck;
    const from = this.#body.spot("nozzle", this.#from);
    mark.lerp(aim, mark.lengthSq() ? 1 - Math.exp(-secs * 5) : 1);
    const flight = clamp(from.distanceTo(mark) / PACE, 0.3, 0.8);
    const [tail, head] = [Math.max(0, swung - LONG), Math.min(flight, swung)];
    this.#stream.pour(from, mark, flight, tail, head);
    if (swung < flight || swung > flight + LONG) return;
    this.#splash(truck, secs);
  }

  #splash(truck: Truck, secs: number): void {
    const dice = this.#dice;
    const { x, y, z } = truck.mark;
    truck.flow += secs * SPLASH;
    for (; truck.flow > 1; truck.flow -= 1) {
      const turn = dice.between(0, Math.PI * 2);
      const far = dice.between(1.5, 6);
      this.#to.set(x + Math.cos(turn) * far, 0, z + Math.sin(turn) * far);
      const long = dice.between(0.35, 0.6) + y * 0.05;
      this.#muck.throw(truck.mark, this.#to, long, dice.between(0.14, 0.42), "slurry");
    }
    if (dice.next() < secs * 5)
      this.#effects.puff({ x, y: Math.max(2, y), z, size: 2.8, driftY: 2 });
  }
}

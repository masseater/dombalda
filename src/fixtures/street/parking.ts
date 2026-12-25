import { Matrix4, Vector3 } from "three/webgpu";
import type { Object3D } from "three/webgpu";
import { Fleet, LIVERY, loadModel } from "#/cast/index.ts";
import type { Effects } from "#/effects/index.ts";
import { lamps, lin } from "#/render/index.ts";
import type { V } from "#/render/index.ts";
import { lotsNear, nearestIn } from "#/rules/index.ts";
import type { Dice } from "#/rules/index.ts";
import type { Foot } from "../convoy.ts";
import { crumple } from "../crumple.ts";
import type { Halos } from "../halos.ts";
import { flung, posed, rolled } from "../rolling.ts";
import type { Mover, Rolling } from "../rolling.ts";
import { patrols } from "./curbs.ts";
import { CAR_KINDS, parkedCars } from "./layout.ts";
import type { CarKind, Parked } from "./layout.ts";

interface Body {
  half: number;
  roof: number;
  long: number;
  light: number;
}

interface Car extends Mover {
  readonly parked: Parked;
  readonly fleet: Fleet;
  readonly row: number;
  readonly body: Matrix4;
  readonly nervous: boolean;
  rolling: Rolling;
  flat: number;
  rests: number;
  kicks: number;
  alarm: number;
}

const BODIES: Record<CarKind, Body> = {
  kei: { half: 0.74, roof: 1.72, long: 3.4, light: 1.2 },
  sedan: { half: 0.89, roof: 1.42, long: 4.6, light: 1 },
  taxi: { half: 0.85, roof: 1.75, long: 4.4, light: 1 },
  van: { half: 0.96, roof: 2.9, long: 4.7, light: 0.85 },
  bus: { half: 1.25, roof: 3.02, long: 10.4, light: 0.45 },
  patrol: { half: 0.89, roof: 1.62, long: 4.6, light: 0.95 },
};
const [AMBER, BEACON] = [0xff9320, 0xff1408];
const [ORANGE, WHITE, RED] = [AMBER, 0xffe2b8, BEACON].map(lin) as [V, V, V];
const BAR = { x: -0.34, y: 1.62, z: 0.38 } as const;
const UNDER = 0.62;
const EDGE = 1.4;
const SCARES = 2.2;
const PRESS = 0.12;
const SEEN = 300;
const LOUD = 3;

export class Parking {
  readonly objects: readonly Object3D[];
  readonly #fleets: readonly Fleet[];
  readonly #cars: readonly Car[];
  readonly #lively = new Set<Car>();
  readonly #effects: Effects;
  readonly #halos: Halos;
  readonly #dice: Dice;
  readonly #at = new Vector3();
  #clock = 0;

  private constructor(
    fleets: readonly Fleet[],
    stands: readonly (readonly Parked[])[],
    effects: Effects,
    halos: Halos,
    dice: Dice,
  ) {
    this.#fleets = fleets;
    this.#effects = effects;
    this.#halos = halos;
    this.#dice = dice;
    this.objects = fleets.map(({ object }) => object);
    this.#cars = fleets.flatMap((fleet, n) =>
      stands[n]!.map((parked, row) => this.#placed(fleet, parked, row)),
    );
  }

  static async open(effects: Effects, halos: Halos, dice: Dice): Promise<Parking> {
    const plain = { kind: "patrol", color: 0xffffff, blinks: false, lit: true } as const;
    const all = [...parkedCars(), ...patrols().map((stand) => ({ ...stand, ...plain }))];
    const stands = CAR_KINDS.map((kind) => all.filter((each) => each.kind === kind));
    const models = await Promise.all(CAR_KINDS.map(loadModel));
    const fleets = models.map((model, n) => {
      const lamp = CAR_KINDS[n] === "patrol" ? BEACON : AMBER;
      const livery = { ...LIVERY.friend, lamp };
      return new Fleet(model, {
        most: stands[n]!.length,
        near: 100,
        far: 460,
        shade: 260,
        dyed: true,
        dust: 0.3,
        bend: crumple,
        livery: { friend: livery, foe: livery },
      });
    });
    return new Parking(fleets, stands, effects, halos, dice);
  }

  #placed(fleet: Fleet, parked: Parked, row: number): Car {
    const { kind, x, z, face, color } = parked;
    const { half, roof } = BODIES[kind];
    const car: Car = {
      parked,
      fleet,
      row,
      face,
      at: new Vector3(x, 0, z),
      size: { half, roof },
      body: new Matrix4(),
      nervous: this.#dice.next() < 0.4,
      rolling: flung({ x: 0, y: 0, z: 0 }, 0, 0),
      flat: 0,
      rests: 0,
      kicks: 0,
      alarm: 0,
    };
    fleet.tint(row, { color, bright: 0, seed: this.#dice.next() });
    this.#laid(car);
    fleet.show(row, true);
    return car;
  }

  #laid(car: Car): void {
    posed(car.rolling, car, 0, car.body);
    car.fleet.lay(car.row, 0, car.body);
  }

  tread({ x, z, radius }: Foot): void {
    let loud = LOUD;
    for (const car of this.#cars) {
      if (car.flat > 0) continue;
      const far = Math.hypot(car.at.x - x, car.at.z - z);
      if (far > radius * SCARES) continue;
      if (far > radius + EDGE) this.#startled(car);
      else if (this.#lively.has(car) && !car.rolling.landed) continue;
      else if (far < radius * UNDER || car.kicks > 1) this.#pressed(car, loud-- > 0);
      else this.#kicked(car, x, z, loud-- > 0);
    }
  }

  #startled(car: Car): void {
    if (car.nervous && car.alarm < -8) car.alarm = this.#dice.between(5, 9);
  }

  #pressed(car: Car, loud: boolean): void {
    car.flat = 0.01;
    car.rests = car.at.y;
    this.#lively.add(car);
    if (!loud) return;
    const { x, z } = car.at;
    const y = car.size.roof * 0.6;
    this.#effects.glass({ x, y, z, dirY: 0.3, spread: 1, speed: 15, count: 7, size: 0.5 });
    this.#effects.sparks({ x, y, z, dirY: 0.3, spread: 1.3, speed: 20, count: 7, size: 0.9 });
    this.#effects.rubble({ x, y: 0.6, z, spread: 1, speed: 12, count: 2, size: 0.4 });
  }

  #kicked(car: Car, x: number, z: number, loud: boolean): void {
    const dice = this.#dice;
    const { at, parked } = car;
    const { light } = BODIES[parked.kind];
    const away = Math.atan2(at.z - z, at.x - x) + dice.between(-0.3, 0.3);
    const [dirX, dirZ] = [Math.cos(away), Math.sin(away)];
    const pace = dice.between(8, 15) * light;
    const go = { x: dirX * pace, y: dice.between(9, 14) * light, z: dirZ * pace };
    const way = Math.sin(away - car.face) > 0 ? 1 : -1;
    const rolls = way * dice.between(1.8, 3.6) * light;
    car.rolling = { ...flung(go, rolls, dice.between(-1.6, 1.6)), roll: car.rolling.roll };
    car.kicks++;
    this.#lively.add(car);
    if (!loud) return;
    const from = { x: at.x, y: 0.7, z: at.z, dirX: dirX * 0.6, dirZ: dirZ * 0.6, dirY: 0.5 };
    this.#effects.sparks({ ...from, spread: 0.8, speed: 26, count: 8, size: 0.9 });
    this.#effects.glass({ ...from, spread: 0.9, speed: 13, count: 5, size: 0.45 });
  }

  step(secs: number, eye: Vector3): void {
    this.#clock += secs;
    for (const car of this.#lively) this.#moved(car, secs);
    for (const car of this.#cars) {
      car.alarm -= secs;
      this.#lit(car, eye);
    }
    for (const fleet of this.#fleets) fleet.view(eye);
  }

  #moved(car: Car, secs: number): void {
    const { rolling, at } = car;
    if (car.flat > 0) {
      car.flat = Math.min(1, car.flat + secs / PRESS);
      car.fleet.crush(car.row, car.flat);
      at.y = car.rests * (1 - car.flat * 0.86);
      if (car.flat === 1) this.#lively.delete(car);
    } else {
      rolling.age += secs;
      if (rolled(rolling, car, secs)) this.#slammed(car);
      this.#walled(car, secs);
      const { go, rolls } = rolling;
      const calm = Math.hypot(go.x, go.y, go.z) < 0.4 && Math.abs(rolls) < 0.15;
      if (rolling.landed && calm) this.#lively.delete(car);
    }
    this.#laid(car);
  }

  #walled({ at, size, rolling: { go } }: Car, secs: number): void {
    const near = lotsNear(at.x, at.z, size.half);
    if (!near.some((lot) => lot.h > at.y && nearestIn(lot, at.x, at.z).far < size.half)) return;
    const hard = Math.hypot(go.x, go.z);
    at.x -= go.x * secs * 2;
    at.z -= go.z * secs * 2;
    go.x *= -0.25;
    go.z *= -0.25;
    if (hard > 6) this.#dented(at);
  }

  #dented({ x, y, z }: Vector3): void {
    this.#effects.puff({ x, y: y + 1, z, size: 2.4, secs: 1.4 });
    this.#effects.glass({ x, y: y + 1, z, spread: 1, speed: 9, count: 5, size: 0.5 });
  }

  #slammed({ at: { x, z }, parked }: Car): void {
    const big = parked.kind === "bus" ? 1.8 : 1;
    this.#effects.puff({ x, y: 1.6 * big, z, size: 2.6 * big, secs: 1.5, tone: "earth" });
    this.#effects.sparks({ x, y: 0.4, z, dirY: 0.5, spread: 1.3, speed: 20, count: 9, size: 0.9 });
    this.#effects.thud(x, z, 0.5 * big);
  }

  #lit(car: Car, eye: Vector3): void {
    const { at, fleet, row, parked, flat, kicks } = car;
    const night = lamps.value;
    const far = Math.hypot(at.x - eye.x, at.z - eye.z);
    if (far > SEEN) return;
    const whole = flat === 0 && kicks === 0;
    if (parked.kind === "patrol") {
      this.#warned(car, night);
      if (whole && night > 0.1) this.#ends(car, WHITE, RED, 0.8, night * 0.9);
      return;
    }
    const flashing = car.alarm > 0 || (parked.blinks && whole);
    const on = flat === 0 && flashing && (this.#clock * 1.35 + row * 0.41) % 1 < 0.5;
    fleet.worn(row, 0, on ? 1 : 0);
    if (on) this.#ends(car, ORANGE, ORANGE, 0.55, 0.25 + night * 0.7);
    else if (parked.lit && whole && night > 0.1) this.#ends(car, WHITE, RED, 0.8, night * 0.9);
  }

  #warned({ fleet, row, flat, body, at: { x, z } }: Car, night: number): void {
    fleet.worn(row, 0, flat > 0 ? 0 : 1);
    if (flat > 0) return;
    const turn = (this.#clock * 1.9 + row * 0.37) % 1;
    for (const side of [1, -1]) {
      const beam = Math.max(0, Math.sin((turn + (side > 0 ? 0 : 0.5)) * Math.PI * 2)) ** 2;
      const at = this.#at.set(BAR.x, BAR.y, side * BAR.z).applyMatrix4(body);
      this.#halos.put(at, 2.6, RED, 0.25 + beam * (0.75 + night));
      const power = beam * night * 26;
      if (power > 1) this.#effects.shine({ x, y: 2.4, z, tint: RED, power });
    }
  }

  #ends({ parked, body }: Car, front: V, rear: V, size: number, bright: number): void {
    const { half, long } = BODIES[parked.kind];
    for (const side of [0.72, -0.72])
      for (const way of [1, -1] as const) {
        const at = this.#at.set(way * (long / 2 + 0.05), 0.72, side * half).applyMatrix4(body);
        this.#halos.put(at, size, way > 0 ? front : rear, way > 0 ? bright : bright * 0.6);
      }
  }
}

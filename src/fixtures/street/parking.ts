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
import { BODIES, whole } from "./cars.ts";
import type { Car } from "./cars.ts";
import { kobans, patrols } from "./curbs.ts";
import { swayed } from "./driving.ts";
import { hopped, leapAt, lofted, settled, tossed } from "./hops.ts";
import { CAR_KINDS, parkedCars, spareCars } from "./layout.ts";
import type { Parked } from "./layout.ts";
import { Traffic } from "./traffic.ts";

const [AMBER, BEACON] = [0xff9320, 0xff1408];
const [ORANGE, WHITE, RED] = [AMBER, 0xffe2b8, BEACON].map(lin) as [V, V, V];
const BAR = { x: -0.34, y: 1.62, z: 0.38 } as const;
const GLOBE = { x: -0.05, y: 2.98, z: 2.36 } as const;
const BEACONS = { patrol: true, koban: true } as const;
const UNDER = 0.62;
const EDGE = 1.4;
const SCARES = 2.2;
const PRESS = 0.12;
const SEEN = 300;
const LOUD = 3;
const SHOCKS = 5;
const FEARS = { street: 60, avenue: 135, spread: 1.6 } as const;

export class Parking {
  readonly objects: readonly Object3D[];
  readonly #fleets: readonly Fleet[];
  readonly #cars: readonly Car[];
  readonly #lively = new Set<Car>();
  readonly #hopping = new Set<Car>();
  readonly #traffic: Traffic;
  #feet: Foot[] = [];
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
    this.#traffic = new Traffic(this.#cars, effects, dice);
  }

  static async open(effects: Effects, halos: Halos, dice: Dice): Promise<Parking> {
    const looks = { kind: "patrol", color: 0xffffff } as const;
    const plain = { ...looks, blinks: false, lit: true, manned: false };
    const police = patrols().map((stand) => ({ ...stand, ...plain }));
    const boxes = kobans().map((stand) => ({ ...stand, ...plain, kind: "koban" as const }));
    const all = [...parkedCars(), ...police, ...boxes, ...spareCars()];
    const stands = CAR_KINDS.map((kind) => all.filter((each) => each.kind === kind));
    const models = await Promise.all(CAR_KINDS.map(loadModel));
    const fleets = models.map((model, n) => {
      const lamp = CAR_KINDS[n]! in BEACONS ? BEACON : AMBER;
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
    const shown = x !== 0 || z !== 0;
    const least = FEARS[Math.abs(z) < 16 ? "avenue" : "street"];
    const fear = this.#dice.between(least, least * FEARS.spread);
    const car: Car = {
      parked,
      fleet,
      row,
      face,
      at: new Vector3(x, 0, z),
      size: { half, roof },
      body: new Matrix4(),
      nervous: this.#dice.next() < 0.4,
      fear,
      hop: settled(),
      drive: null,
      waits: this.#dice.between(0, 0.9),
      shown,
      rolling: flung({ x: 0, y: 0, z: 0 }, 0, 0),
      flat: 0,
      rests: 0,
      kicks: 0,
      alarm: 0,
    };
    fleet.tint(row, { color, bright: 0, seed: this.#dice.next() });
    this.#laid(car);
    fleet.show(row, shown);
    return car;
  }

  #laid(car: Car): void {
    if (car.drive) swayed(car.drive, car, car.body);
    else posed(car.rolling, car, 0, car.body);
    if (this.#hopping.has(car)) lofted(car.hop, car.body);
    car.fleet.lay(car.row, 0, car.body);
  }

  walked(foot: Foot): void {
    this.#feet.push(foot);
    this.tread(foot);
  }

  tread({ x, z, radius }: Foot): void {
    let loud = LOUD;
    for (const car of this.#cars) {
      if (car.flat > 0 || !car.shown) continue;
      const far = Math.hypot(car.at.x - x, car.at.z - z);
      if (far > radius * SCARES) continue;
      if (far > radius + EDGE) this.#startled(car);
      else if (this.#lively.has(car) && !car.rolling.landed) continue;
      else if (far < radius * UNDER || car.kicks > 1 || !BODIES[car.parked.kind].light)
        this.#pressed(car, loud-- > 0);
      else this.#kicked(car, x, z, loud-- > 0);
    }
  }

  shaken(x: number, z: number, power: number): void {
    for (const car of this.#cars) {
      if (!car.shown || car.flat > 0 || this.#lively.has(car)) continue;
      const leap = leapAt(power, Math.hypot(car.at.x - x, car.at.z - z));
      const rise = leap * Math.min(1, BODIES[car.parked.kind].light);
      if (rise <= 0) continue;
      tossed(car.hop, rise, this.#dice);
      this.#hopping.add(car);
      if (rise > SHOCKS) this.#startled(car);
    }
  }

  #startled(car: Car): void {
    if (car.nervous && car.alarm < -8) car.alarm = this.#dice.between(5, 9);
  }

  #pressed(car: Car, loud: boolean): void {
    this.#stopped(car);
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

  #stopped(car: Car): { x: number; z: number } {
    const { drive } = car;
    if (this.#hopping.delete(car)) car.at.y = car.hop.lift;
    Object.assign(car.hop, settled());
    car.drive = null;
    if (!drive) return { x: 0, z: 0 };
    const { turn, speed } = drive;
    return { x: Math.cos(turn) * speed, z: Math.sin(turn) * speed };
  }

  #kicked(car: Car, x: number, z: number, loud: boolean): void {
    const dice = this.#dice;
    const ran = this.#stopped(car);
    const { at, parked } = car;
    const { light } = BODIES[parked.kind];
    const away = Math.atan2(at.z - z, at.x - x) + dice.between(-0.3, 0.3);
    const [dirX, dirZ] = [Math.cos(away), Math.sin(away)];
    const pace = dice.between(8, 15) * light;
    const go = {
      x: dirX * pace + ran.x * 0.7,
      y: dice.between(9, 14) * light,
      z: dirZ * pace + ran.z * 0.7,
    };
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
    for (const car of this.#hopping) {
      if (!hopped(car.hop, secs)) this.#hopping.delete(car);
      this.#laid(car);
    }
    for (const car of this.#lively) this.#moved(car, secs);
    for (const car of this.#traffic.step(secs, eye, this.#feet, this.#cars)) this.#laid(car);
    this.#feet = [];
    for (const car of this.#cars) {
      car.alarm -= secs;
      car.fleet.show(car.row, car.shown);
      if (car.shown) this.#lit(car, eye);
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
    const { at, fleet, row, parked, flat, drive } = car;
    const night = lamps.value;
    const far = Math.hypot(at.x - eye.x, at.z - eye.z);
    if (far > SEEN) return;
    const sound = whole(car);
    if (parked.kind === "koban") {
      fleet.worn(row, 0, flat ? 0 : 0.4 + night * 0.6);
      const at = this.#at.set(GLOBE.x, GLOBE.y, GLOBE.z).applyMatrix4(car.body);
      if (!flat) this.#halos.put(at, 3, RED, 0.2 + night);
      return;
    }
    if (parked.kind === "patrol") {
      this.#warned(car, night);
      if (sound && night > 0.1) this.#ends(car, WHITE, RED, 0.8, night * 0.9);
      return;
    }
    const flashing = car.alarm > 0 || (drive && drive.mood !== "calm") || (parked.blinks && sound);
    const on = flat === 0 && flashing && (this.#clock * 1.35 + row * 0.41) % 1 < 0.5;
    fleet.worn(row, 0, on ? 1 : 0);
    if (on) this.#ends(car, ORANGE, ORANGE, 0.55, 0.25 + night * 0.7);
    const bright = drive ? Math.max(0.35, night) : night;
    if ((parked.lit || drive) && sound && bright > 0.1)
      this.#ends(car, WHITE, RED, 0.8, bright * 0.9);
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

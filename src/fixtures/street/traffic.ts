import type { Vector3 } from "three/webgpu";
import type { Effects } from "#/effects/index.ts";
import type { Dice } from "#/rules/index.ts";
import type { Foot } from "../convoy.ts";
import { whole } from "./cars.ts";
import type { Car } from "./cars.ts";
import { ahead, arrived, driven, HALTS, setOff, skids } from "./driving.ts";
import type { Drive } from "./driving.ts";
import { arrival, dash, escape } from "./roads.ts";
import type { Spot } from "./roads.ts";

const LOOK = 16;
const PATIENCE = 2.4;
const BESIDE = 1.75;
const BLOCKED = { near: 16, far: 30, wide: 9 } as const;
const PASSING = { wide: 2.6, tight: 9, better: 4, clear: 14 } as const;
const ROOF = 14;
const CROWD = { near: 120, least: 11, dashes: 0.5 } as const;
const CALLS = 0.55;
const GLANCES = 3;
const UNSEEN = { eye: 150, beast: 115, moving: 9, still: 2 } as const;
const REFUGE = { x: 300, z: 145 } as const;
const SMOKES = 160;

const CELL = 18;
const AROUND = [-CELL, 0, CELL].flatMap((x) => [-CELL, 0, CELL].map((z) => [x, z] as const));

const cellOf = (x: number, z: number): number => Math.round(x / CELL) * 1000 + Math.round(z / CELL);

const apart = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);

export class Traffic {
  readonly #cars: readonly Car[];
  readonly #effects: Effects;
  readonly #dice: Dice;
  readonly #cells = new Map<number, Car[]>();
  #called = 0;
  #frame = 0;

  constructor(cars: readonly Car[], effects: Effects, dice: Dice) {
    this.#cars = cars.filter(({ parked }) => parked.manned);
    this.#effects = effects;
    this.#dice = dice;
  }

  step(secs: number, eye: Vector3, feet: readonly Foot[], all: readonly Car[]): Car[] {
    const moved: Car[] = [];
    const looks = this.#frame++ % GLANCES === 0;
    if (looks) this.#sorted(all);
    for (const car of this.#cars) {
      if (!car.shown || !whole(car)) continue;
      if (car.drive) {
        this.#runs(car, car.drive, feet);
        if (looks) this.#looks(car, car.drive);
        driven(car.drive, car, secs);
        this.#smoked(car, car.drive, secs, eye);
        if (car.drive.stuck > PATIENCE) this.#gaveUp(car, eye, feet);
        else if (arrived(car.drive)) car.drive = null;
        moved.push(car);
      } else if (feet.some((foot) => apart(foot, car.at) < car.fear)) {
        car.waits -= secs;
        if (car.waits < 0) this.#flees(car, feet);
      }
    }
    this.#called += secs;
    if (this.#called > CALLS && feet.length) this.#call(eye, feet, all);
    return moved;
  }

  #sorted(all: readonly Car[]): void {
    this.#cells.clear();
    for (const car of all) {
      if (!car.shown) continue;
      const key = cellOf(car.at.x, car.at.z);
      const cell = this.#cells.get(key);
      if (cell) cell.push(car);
      else this.#cells.set(key, [car]);
    }
  }

  #around({ x, z }: Spot): Car[] {
    return AROUND.flatMap(([u, w]) => this.#cells.get(cellOf(x + u, z + w)) ?? []);
  }

  #gaveUp(car: Car, eye: Vector3, feet: readonly Foot[]): void {
    car.shown = !this.#unseen(car.at, eye, feet);
    if (car.shown) this.#flees(car, feet);
    else car.drive = null;
  }

  #flees(car: Car, feet: readonly Foot[]): void {
    const { x, z } = car.at;
    car.drive = setOff(escape({ x, z }, feet, this.#dice), car.face, "flees", this.#dice);
    car.waits = this.#dice.between(0.3, 1.2);
  }

  #runs(car: Car, drive: Drive, feet: readonly Foot[]): void {
    if (drive.brakes && drive.speed < HALTS) {
      this.#flees(car, feet);
      return;
    }
    const bold = drive.mood === "bold";
    const wide = bold ? 0 : BLOCKED.wide;
    const near = (bold ? [8] : [BLOCKED.near, BLOCKED.far]).map((by) => ahead(drive, by));
    drive.brakes ||= feet.some(
      (foot) =>
        (drive.mood === "calm" && apart(foot, car.at) < car.fear * 0.8) ||
        (drive.gone > drive.spins + 10 &&
          near.some((spot) => apart(foot, spot) < foot.radius + wide)),
    );
  }

  #looks(car: Car, drive: Drive): void {
    const waits = drive.speed < HALTS;
    const near = this.#around(car.at).filter((other) => {
      const both = waits && other.drive && other.drive.speed < HALTS;
      return other !== car && (!both || other.fear > car.fear);
    });
    const free = (shy: number): number => {
      for (let by = 2; by < LOOK; by += 1.5) {
        const spot = ahead(drive, by, shy);
        if (near.some((other) => apart(other.at, spot) < BESIDE)) return by;
      }
      return Infinity;
    };
    drive.room = free(drive.wants);
    if (drive.wants !== 0 && free(0) > PASSING.clear) drive.wants = 0;
    if (drive.room > PASSING.tight || !near.some((other) => !other.drive)) return;
    const other = drive.wants ? 0 : Math.abs(car.at.z) < ROOF ? PASSING.wide : -PASSING.wide;
    const room = free(other);
    if (room < drive.room + PASSING.better) return;
    drive.wants = other;
    drive.room = room;
  }

  #smoked({ at, face }: Car, drive: Drive, secs: number, eye: Vector3): void {
    if (!skids(drive) || this.#dice.next() > secs * 16 || apart(at, eye) > SMOKES) return;
    const [x, z] = [at.x - Math.cos(face) * 1.6, at.z - Math.sin(face) * 1.6];
    this.#effects.puff({ x, y: 0.7, z, size: 1.5, secs: 0.9, tone: "steam" });
  }

  #call(eye: Vector3, feet: readonly Foot[], all: readonly Car[]): void {
    this.#called = 0;
    for (const car of this.#cars) if (car.shown && this.#rests(car, eye, feet)) car.shown = false;
    const focus = feet.toSorted((a, b) => apart(a, eye) - apart(b, eye))[0]!;
    const crowd = this.#cars.filter((car) => car.drive && apart(car.at, focus) < CROWD.near);
    const spare = this.#cars.filter((car) => !car.shown && whole(car));
    if (crowd.length >= CROWD.least || !spare.length) return;
    const bold = this.#dice.next() < CROWD.dashes ? dash(focus, this.#dice) : null;
    const comes = bold ?? arrival(focus, this.#dice);
    if (!comes || !this.#unseen(comes.stand, eye, feet)) return;
    const { stand, route } = comes;
    const { moving, still } = UNSEEN;
    if (all.some((car) => car.shown && apart(car.at, stand) < (car.drive ? moving : still))) return;
    const car = this.#dice.pick(spare);
    car.at.set(stand.x, 0, stand.z);
    car.face = stand.face;
    car.shown = true;
    car.drive = setOff(route, stand.face, bold ? "bold" : "calm", this.#dice);
    car.drive.speed = 11;
  }

  #unseen(at: Spot, eye: Vector3, feet: readonly Foot[]): boolean {
    return apart(at, eye) > UNSEEN.eye && feet.every((foot) => apart(at, foot) > UNSEEN.beast);
  }

  #rests({ at, drive, flat, kicks }: Car, eye: Vector3, feet: readonly Foot[]): boolean {
    if (drive || flat || kicks) return false;
    const away = Math.abs(at.x) > REFUGE.x || Math.abs(at.z) > REFUGE.z;
    return away && this.#unseen(at, eye, feet);
  }
}

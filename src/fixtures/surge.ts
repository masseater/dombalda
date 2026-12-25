import type { Effects } from "#/effects/index.ts";
import { EDGE, STREETS } from "#/rules/index.ts";
import type { Dice } from "#/rules/index.ts";

interface Front {
  x: number;
  z: number;
  wayX: number;
  wayZ: number;
  half: number;
  size: number;
  pace: number;
  age: number;
  due: number;
  side: number;
}

const LASTS = 3.8;
const SLOWS = 1.5;
const EVERY = 0.2;
const AVENUE = 13;
const LANE = 4;

const nearest = (lines: readonly number[], at: number): number =>
  lines
    .flatMap((line) => [line, -line])
    .reduce((best, line) => (Math.abs(line - at) < Math.abs(best - at) ? line : best));

export class Surge {
  readonly #effects: Effects;
  readonly #dice: Dice;
  #fronts: Front[] = [];

  constructor(effects: Effects, dice: Dice) {
    this.#effects = effects;
    this.#dice = dice;
  }

  avenue(x: number, size: number, pace: number): void {
    for (const wayX of [1, -1])
      this.#sent({ x, z: 0, wayX, wayZ: 0, half: AVENUE, size, pace, age: 0, due: 0, side: wayX });
  }

  streets(x: number, z: number, size: number, pace: number): void {
    const [side, back] = [nearest(STREETS.x, x), nearest([STREETS.z[1]], z)];
    for (const way of [1, -1]) {
      const own = { half: LANE, size, pace, age: 0, due: 0.1, side: way };
      this.#sent({ ...own, x: side, z, wayX: 0, wayZ: way });
      if (Math.abs(back - z) < 60) this.#sent({ ...own, x, z: back, wayX: way, wayZ: 0 });
    }
  }

  #sent(front: Front): void {
    this.#fronts.push(front);
  }

  step(secs: number): void {
    this.#fronts = this.#fronts.filter((front) => {
      front.age += secs;
      front.due -= secs;
      const pace = front.pace * Math.exp(-front.age / SLOWS);
      front.x += front.wayX * pace * secs;
      front.z += front.wayZ * pace * secs;
      const inland = Math.abs(front.x) < EDGE.x && Math.abs(front.z) < EDGE.z;
      if (inland && front.due <= 0) this.#rolled(front, pace);
      return inland && front.age < LASTS;
    });
  }

  #rolled(front: Front, pace: number): void {
    const dice = this.#dice;
    front.due = EVERY;
    const { x, z, wayX, wayZ, half, age } = front;
    const size = front.size * (1 - (age / LASTS) * 0.5) * dice.between(0.8, 1.15);
    const off = front.side * dice.between(0.35, 1) * half;
    front.side *= -1;
    const [driftX, driftZ] = [wayX, wayZ].map((way) => way * pace * 0.45) as [number, number];
    this.#effects.puff({
      x: x + wayZ * off,
      y: size * 0.62,
      z: z + wayX * off,
      size,
      driftX,
      driftZ,
      secs: 3.4,
    });
  }
}

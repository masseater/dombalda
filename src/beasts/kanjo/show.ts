import { Vector3 } from "three/webgpu";
import type { Cars, Rig } from "#/cast/index.ts";
import type { Effects } from "#/effects/index.ts";
import { actionOf } from "#/heroes/index.ts";
import { TAU } from "#/math.ts";
import type { Dice } from "#/rules/index.ts";
import type { Playhead, Scene } from "../playhead.ts";
import { inward, outward } from "../space.ts";
import type { Stance } from "../stance.ts";
import type { Coil } from "./coil.ts";
import { WRECK } from "./lines.ts";

export interface Troupe {
  rig: Rig;
  effects: Effects;
  cars: Cars;
  coil: Coil;
  head: Playhead;
  dice: Dice;
  neck: number;
}

export interface Mood {
  speed: number;
  angry: number;
  horn: number;
}

const TALL = 27;
const SPARK: [number, number, number] = [0.86, 0.94, 1];
const SWUNG = {
  head: { at: "jaw", lamps: ["eyeR", "eyeL"], wide: 3.4 },
  tail: { at: "tail", lamps: ["stopR", "stopL"], wide: 2.6 },
} as const;
const SWINGS: Partial<Record<Scene, readonly [keyof typeof SWUNG, number, number]>> = {
  attack0: ["head", 0.1, 0.26],
  attack1: ["head", 0.09, 0.34],
  attack2: ["tail", 0.26, 0.64],
  a: ["head", 0.44, 1.16],
  b: ["head", 0.4, 2.35],
  eat: ["head", 0.17, 0.3],
};
export const FIRED = 0.62;

export class Show {
  readonly #with: Troupe;
  readonly #owners = { head: {}, tail: {} };
  readonly #acts: Partial<Record<Scene, (stance: Stance) => void>>;
  #dust = 0;
  #breath = 1;

  constructor(troupe: Troupe) {
    this.#with = troupe;
    this.#acts = {
      attack0: (stance) => this.#clanks(stance, 0.18, 26),
      attack1: (stance) => this.#clanks(stance, 0.2, 14),
      attack2: (stance) => this.#whips(stance),
      a: (stance) => this.#rushes(stance),
      b: (stance) => this.#circles(stance),
      eat: (stance) => this.#devours(stance),
      ult: (stance) => this.#fires(stance),
      leap: (stance) => this.#leaps(stance),
      down: (stance) => this.#drops(stance),
      dead: (stance) => this.#derails(stance),
    };
  }

  play(stance: Stance, mood: Mood, secs: number): void {
    const { scene } = this.#with.head;
    this.#swings(stance, scene);
    if (secs <= 0) return;
    this.#dusts(stance, mood.speed, secs);
    this.#sparkles(stance, mood, secs);
    if (scene === "calm") this.#breathes(stance, mood.speed, secs);
    this.#acts[scene]?.(stance);
  }

  stamp(stance: Stance, local: Vector3, wide: number): void {
    const { effects } = this.#with;
    const { x, z } = outward(stance, local, new Vector3());
    const size = wide * stance.size;
    effects.puff({ x, y: 0.8, z, size, secs: 1.4, tone: "earth" });
    effects.scar({ x, z, size, kind: "crack" });
    effects.thud(x, z, stance.size);
  }

  slam({ size }: Stance, n: number): void {
    const { effects, coil } = this.#with;
    const { x, z } = coil.trail.points[n]!;
    effects.puff({ x, y: 0.8, z, size: 6.5 * size, secs: 1.4, tone: "earth" });
    effects.thud(x, z, size * 1.2);
  }

  #spot(stance: Stance, name: string): Vector3 {
    const { rig } = this.#with;
    const { bone, at } = rig.mark(name);
    const place = rig.place(bone);
    return outward(stance, at.applyQuaternion(place.turn).add(place.at), new Vector3());
  }

  #swings(stance: Stance, scene: Scene): void {
    const { effects, head, rig } = this.#with;
    const swing = SWINGS[scene];
    if (!swing || !head.within(swing[1], swing[2])) return;
    const { at, lamps, wide } = SWUNG[swing[0]];
    effects.sweep(this.#owners[swing[0]], {
      at: this.#spot(stance, at),
      wide: wide * stance.size,
      team: rig.team,
      lamps: lamps.map((name) => this.#spot(stance, name)),
    });
  }

  #clanks(stance: Stance, when: number, count: number): void {
    const { effects, head } = this.#with;
    if (!head.hits(when)) return;
    const { x, y, z } = this.#spot(stance, "jaw");
    effects.sparks({ x, y, z, dirY: 0.4, spread: 1.3, speed: 36, count, size: 1 });
  }

  #grinds(stance: Stance, car: number, count: number, speed: number): void {
    const { cars, dice, effects } = this.#with;
    const way = cars.ways[car]!;
    const pivot = cars.pivots[car + 1]!;
    const side = dice.pick([1.3, -1.3]);
    const local = new Vector3(pivot.x - way.z * side, pivot.y - 2.7, pivot.z + way.x * side);
    if (local.y > 1.6) return;
    const { x, z } = outward(stance, local, new Vector3());
    const [c, s] = [Math.cos(stance.face), Math.sin(stance.face)];
    const [dirX, dirZ] = [-(way.x * c - way.z * s), -(way.x * s + way.z * c)];
    const { size } = stance;
    if (dice.next() < 0.45) effects.flash(x, 2.5, z, (2.6 + count * 0.22) * size);
    const spray = { dirX, dirY: 0.35, dirZ, spread: 0.35, speed, count, size: 0.9 * size };
    effects.sparks({ x, y: 0.5, z, ...spray });
  }

  #dusts(stance: Stance, speed: number, secs: number): void {
    const { coil, dice, effects } = this.#with;
    this.#dust -= secs;
    if (this.#dust > 0 || stance.lift > 2) return;
    const sweeps = coil.scraped.length > 6;
    if (!sweeps && speed < 14) return;
    this.#dust = 0.07;
    const n = sweeps ? dice.pick(coil.scraped) : Math.floor(dice.next() * 34);
    const { x, y, z } = coil.trail.points[n]!;
    if (y > 1) return;
    const { size, vx, vz } = stance;
    effects.puff({
      x,
      y: 0.8,
      z,
      size: (3.4 + Math.max(speed, sweeps ? 40 : 0) * 0.045) * size,
      driftX: vx * 0.16,
      driftZ: vz * 0.16,
      secs: 1.2,
      tone: "earth",
    });
    if ((speed > 34 || sweeps) && dice.next() < 0.7)
      this.#grinds(stance, 3 + Math.floor(dice.next() * 4), 7, 38);
  }

  #sparkles(stance: Stance, { angry, horn }: Mood, secs: number): void {
    const { dice, effects } = this.#with;
    if (angry < 0.35 || horn < 0.7 || dice.next() > secs * 5 * angry) return;
    const bows = [this.#spot(stance, "bowR!"), this.#spot(stance, "bowL!")] as const;
    effects.arc(...bows, 0.5 * stance.size);
    const { x, y, z } = dice.pick(bows);
    effects.sparks({ x, y, z, dirY: 0.2, spread: 1, speed: 20, count: 9, size: 0.8 });
  }

  #breathes(stance: Stance, speed: number, secs: number): void {
    const { dice, effects } = this.#with;
    this.#breath -= secs;
    if (this.#breath > 0 || speed > 20) return;
    this.#breath = dice.between(2.2, 4.6);
    const { x, y, z } = this.#spot(stance, "jaw");
    const [driftX, driftZ] = [Math.cos(stance.face) * 9, Math.sin(stance.face) * 9];
    const drift = { driftX, driftY: -1, driftZ };
    effects.puff({ x, y, z, size: 3.2 * stance.size, ...drift, secs: 1.2, tone: "steam" });
  }

  #whips(stance: Stance): void {
    const { head } = this.#with;
    if (head.every(0.04) && head.within(0.12, 0.66)) this.#grinds(stance, 4, 9, 46);
    if (!head.hits(0.46)) return;
    this.stamp(stance, inward(stance, this.#spot(stance, "tail"), new Vector3()), 9);
  }

  #rushes(stance: Stance): void {
    const { effects, head } = this.#with;
    const { size, x, z, face } = stance;
    if (head.within(0.12, 0.46) && head.every(0.03))
      for (const car of [3, 4]) this.#grinds(stance, car, 10, 48);
    if (head.hits(0.22)) this.stamp(stance, new Vector3(-8, 0, 0), 9);
    if (head.hits(0.47)) {
      const { reach, area } = actionOf("kanjo", "a", 0, size);
      effects.peel({ x, z, face, long: reach, wide: area!.wide * 0.8, secs: 0.62 });
    }
    if (head.within(0.46, 1.16) && head.every(0.025))
      for (const car of [3, 5]) this.#grinds(stance, car, head.at > 1.05 ? 16 : 9, 58);
  }

  #circles(stance: Stance): void {
    const { effects, head } = this.#with;
    if (!head.within(0.4, 2.35)) return;
    if (head.every(0.05)) for (const car of [3, 5, 7]) this.#grinds(stance, car, 8, 52);
    if (!head.every(0.09)) return;
    const { x, z } = this.#spot(stance, "jaw");
    effects.puff({ x, y: 1.5, z, size: 8 * stance.size, secs: 1.2, tone: "earth" });
  }

  #devours(stance: Stance): void {
    const { effects, head } = this.#with;
    if (!head.within(0.27, 0.86)) return;
    const { size, face } = stance;
    const { x, y, z } = this.#spot(stance, "jaw");
    effects.crumbs({ x, y, z, power: head.at < 0.5 ? 1.4 : 0.8 });
    this.#clanks(stance, 0.28, 20);
    if (![0.28, 0.33, 0.38, 0.43, 0.48].some((each) => head.hits(each))) return;
    const [dirX, dirZ] = [-Math.cos(face) * 0.4, -Math.sin(face) * 0.4];
    const burst = { x, y, z, dirX, dirY: 0.3, dirZ, spread: 0.7, speed: 20, count: 6, size };
    effects.rubble(burst);
    effects.glass(burst);
  }

  #fires(stance: Stance): void {
    const { dice, effects, head } = this.#with;
    const { size, face } = stance;
    const mouth = this.#spot(stance, "jaw");
    if (head.at < FIRED) {
      const bows = [this.#spot(stance, "bowR!"), this.#spot(stance, "bowL!")] as const;
      const to = bows[0].clone().lerp(bows[1], 0.5);
      const power = (head.at / FIRED) ** 0.7;
      effects.gather(this.#owners.head, { to, reach: TALL * 1.45 * size, power, glow: SPARK });
      if (!head.every(0.045)) return;
      const turn = dice.next() * TAU;
      const far = dice.between(20, 40) * size;
      const from = new Vector3(stance.x + Math.cos(turn) * far, dice.between(6, 13), 0);
      from.z = stance.z + Math.sin(turn) * far;
      effects.arc(from, dice.pick(bows), (0.4 + power * 0.7) * size);
      return;
    }
    const [dirX, dirZ] = [Math.cos(face), Math.sin(face)];
    if (head.hits(FIRED)) {
      effects.flash(mouth.x, mouth.y + 3, mouth.z, 18 * size);
      this.stamp(stance, new Vector3(-6, 0, 0), 9);
    }
    if (head.at < 1.5 && head.every(0.05)) {
      const spray = { dirX, dirY: 0.2, dirZ, spread: 0.9, speed: 60, count: 12, size: 1.1 * size };
      effects.sparks({ x: mouth.x, y: mouth.y + 1, z: mouth.z, ...spray });
      this.#grinds(stance, 3, 8, 30);
    }
    if (head.at > 1.5 && head.every(0.07)) {
      const drift = { driftX: dirX * 5, driftY: 9, driftZ: dirZ * 5 };
      const { x, y, z } = mouth;
      effects.puff({ x, y: y + 2, z, size: 4.5 * size, ...drift, secs: 1.6, tone: "smoke" });
    }
  }

  #leaps(stance: Stance): void {
    const { head } = this.#with;
    if (head.hits(0.1)) this.stamp(stance, new Vector3(-6, 0, 0), 9);
    if (head.hits(0.73)) this.stamp(stance, new Vector3(6, 0, 0), 11);
  }

  #drops(stance: Stance): void {
    if (this.#with.head.hits(0.09)) this.stamp(stance, new Vector3(16, 0, 4), 8);
  }

  #derails(stance: Stance): void {
    const { cars, effects, head, neck } = this.#with;
    if (head.hits(0.86)) this.stamp(stance, new Vector3(20, 0, 9), 13);
    if (head.hits(1.14)) this.stamp(stance, new Vector3(20, 0, 9), 8);
    WRECK.forEach((_, n) => {
      if (stance.parts < n * 1.6 || !head.hits(0.55 + n * 0.09)) return;
      const pivot = cars.pivots[neck + n]!;
      this.stamp(stance, pivot, 9);
      this.#grinds(stance, neck + n, 16, 30);
      const { x, y, z } = outward(stance, pivot, new Vector3());
      effects.flash(x, y + 3, z, 11 * stance.size);
    });
    if (head.at < 1.2 || !head.every(0.28)) return;
    const { x, y, z } = this.#spot(stance, "back");
    effects.puff({ x, y, z, size: 5 * stance.size, driftY: 8, secs: 2.2, tone: "smoke" });
  }
}

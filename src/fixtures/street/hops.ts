import { Euler, Matrix4 } from "three/webgpu";
import { clamp } from "#/math.ts";
import type { Dice } from "#/rules/index.ts";
import { HEAVY } from "../truss.ts";

export interface Hop {
  lift: number;
  rise: number;
  roll: number;
  rolls: number;
  tip: number;
  tips: number;
}

const REACH = { least: 10, per: 14 } as const;
const LEAPS = { per: 9, grows: 0.6, most: 11, least: 0.8 } as const;
const TILTS = { by: 0.11, most: 0.34 } as const;
const SPRING = { pulls: 170, drags: 9 } as const;
const BOUNCE = { back: 0.32, least: 2.4 } as const;
const CALM = 0.03;

export const settled = (): Hop => ({ lift: 0, rise: 0, roll: 0, rolls: 0, tip: 0, tips: 0 });

export function leapAt(power: number, far: number): number {
  const reach = REACH.least + REACH.per * power;
  const leap = Math.min(LEAPS.most, LEAPS.per * power ** LEAPS.grows * (1 - far / reach));
  return leap > LEAPS.least ? leap : 0;
}

export function tossed(hop: Hop, leap: number, dice: Dice): void {
  hop.rise = Math.max(hop.rise, leap);
  hop.rolls += dice.between(-1, 1) * leap * TILTS.by;
  hop.tips += dice.between(-1, 1) * leap * TILTS.by * 0.6;
}

export function hopped(hop: Hop, secs: number): boolean {
  hop.rise -= HEAVY * secs;
  hop.lift += hop.rise * secs;
  if (hop.lift <= 0) {
    hop.lift = 0;
    hop.rise = hop.rise < -BOUNCE.least ? -hop.rise * BOUNCE.back : 0;
    hop.rolls -= (hop.roll * SPRING.pulls + hop.rolls * SPRING.drags) * secs;
    hop.tips -= (hop.tip * SPRING.pulls + hop.tips * SPRING.drags) * secs;
  }
  hop.roll = clamp(hop.roll + hop.rolls * secs, -TILTS.most, TILTS.most);
  hop.tip = clamp(hop.tip + hop.tips * secs, -TILTS.most, TILTS.most);
  const sways = Math.abs(hop.roll) + Math.abs(hop.tip) + Math.abs(hop.rolls) + Math.abs(hop.tips);
  return hop.lift > 0 || hop.rise > 0 || sways > CALM;
}

const turned = new Euler();
const tilted = new Matrix4();

export function lofted({ lift, roll, tip }: Hop, into: Matrix4): void {
  into.multiply(tilted.makeRotationFromEuler(turned.set(roll, 0, tip)));
  into.elements[13]! += lift;
}

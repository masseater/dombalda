import { Euler, Matrix4 } from "three/webgpu";
import type { Vector3 } from "three/webgpu";
import { HEAVY } from "./truss.ts";

const HEART = 0.32;
const SLAMS = 5;

export interface Mover {
  at: Vector3;
  face: number;
  readonly size: { half: number; roof: number };
}

export interface Rolling {
  go: { x: number; y: number; z: number };
  roll: number;
  rolls: number;
  yaws: number;
  age: number;
  landed: boolean;
}

export const flung = (go: Rolling["go"], rolls: number, yaws: number): Rolling => ({
  go,
  roll: 0,
  rolls,
  yaws,
  age: 0,
  landed: false,
});

export function rolled(one: Rolling, mover: Mover, secs: number): boolean {
  const { go } = one;
  const { at, size } = mover;
  go.y -= HEAVY * secs;
  at.x += go.x * secs;
  at.y += go.y * secs;
  at.z += go.z * secs;
  one.roll += one.rolls * secs;
  mover.face += one.yaws * secs;
  const [c, s] = [Math.cos(one.roll), Math.sin(one.roll)];
  const low = Math.max(0, -c) * size.roof + Math.abs(s) * size.half;
  if (at.y > low) return false;
  at.y = low;
  one.landed ||= one.age > 0.3;
  const heart = size.roof * HEART;
  const slope = (c < 0 ? s * size.roof : 0) + Math.sign(s) * c * size.half - s * heart;
  one.rolls -= (slope * HEAVY * 0.35 * secs) / size.half;
  const drag = Math.exp(-secs * 5);
  one.rolls *= Math.exp(-secs * 3.4);
  one.yaws *= drag;
  go.x *= drag;
  go.z *= drag;
  const slammed = go.y < -SLAMS;
  go.y = slammed ? -go.y * 0.2 : 0;
  return slammed;
}

const turn = new Euler();
const shift = new Matrix4();

export function posed({ roll }: Rolling, { at, face }: Mover, sunk: number, into: Matrix4): void {
  into.makeRotationFromEuler(turn.set(roll, -face, 0, "YXZ"));
  into.premultiply(shift.makeTranslation(at.x, at.y - sunk, at.z));
}

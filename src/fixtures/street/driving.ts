import { Euler } from "three/webgpu";
import type { Matrix4 } from "three/webgpu";
import { clamp, ease, mix, mixTurn, TAU, wrapTurn } from "#/math.ts";
import type { Dice } from "#/rules/index.ts";
import type { Mover } from "../rolling.ts";
import type { Route, Spot } from "./roads.ts";

export type Mood = "flees" | "calm" | "bold";

export interface Drive {
  readonly route: Route;
  readonly slant: number;
  readonly spins: number;
  readonly mood: Mood;
  gone: number;
  speed: number;
  turn: number;
  brakes: boolean;
  stuck: number;
  shy: number;
  wants: number;
  room: number;
  tip: number;
  lean: number;
}

export const HALTS = 0.3;
const [BACKS, SPIN] = [10.5, 8];
const PULLS = { go: 6.5, stop: 11 } as const;
const SPACE = { gap: 5.6, eager: 1.7, shies: 0.32 } as const;
const SWAYS = { tip: 0.0085, lean: 0.011, twist: 0.05, pace: 7 } as const;

const wayAt = ({ spots }: Route, n: number): number => {
  const [a, b] = [spots[Math.max(0, n - 1)]!, spots[Math.min(spots.length - 1, n + 1)]!];
  return Math.atan2(b.z - a.z, b.x - a.x);
};

export function setOff(route: Route, face: number, mood: Mood, dice: Dice): Drive {
  const turn = wayAt(route, 0);
  const off = wrapTurn(face - turn);
  const back = Math.abs(off) > Math.PI / 2;
  const slant = back && dice.next() < 0.5 ? off - Math.sign(off) * TAU : off;
  const spins = back ? dice.between(8, 17) : 0;
  return {
    route,
    slant,
    spins,
    mood,
    gone: 0,
    speed: 0,
    turn,
    brakes: false,
    stuck: 0,
    shy: 0,
    wants: 0,
    room: Infinity,
    tip: 0,
    lean: 0,
  };
}

export const arrived = ({ route, gone }: Drive): boolean => gone > route.spots.length - 1.4;

export const skids = ({ slant, spins, gone, speed, brakes }: Drive): boolean =>
  speed > 3 && (brakes || (Math.abs(slant) > 1 && gone > spins && gone < spins + SPIN));

export function ahead({ route, gone, wants }: Drive, by: number, shy = wants): Spot {
  const n = Math.min(route.spots.length - 1, Math.floor(gone + by));
  const { x, z } = route.spots[n]!;
  const turn = wayAt(route, n);
  return { x: x + Math.sin(turn) * shy, z: z - Math.cos(turn) * shy };
}

export function driven(drive: Drive, mover: Mover, secs: number): void {
  const { route, slant, spins } = drive;
  const last = route.spots.length - 1;
  const freed = ease((drive.gone - spins) / SPIN);
  const backing = Math.abs(slant) > 1 && freed < 0.6;
  const pace = Math.max(0.6, route.pace[Math.min(last, Math.ceil(drive.gone))]!);
  const free = Math.max(0, drive.room - SPACE.gap) * SPACE.eager;
  const limit = drive.brakes ? 0 : Math.min(pace, free, backing ? BACKS : Infinity);
  const gain = clamp(limit - drive.speed, -PULLS.stop * secs, PULLS.go * secs);
  drive.speed += gain;
  drive.stuck = drive.speed < HALTS ? drive.stuck + secs : 0;
  const by = Math.max(drive.speed * secs, 1e-3);
  drive.gone = Math.min(last, drive.gone + by);
  drive.room -= by;
  const aside = clamp(drive.wants - drive.shy, -by * SPACE.shies, by * SPACE.shies);
  drive.shy += aside;
  const n = Math.min(last - 1, Math.floor(drive.gone));
  const share = drive.gone - n;
  const [a, b] = [route.spots[n]!, route.spots[n + 1]!];
  const turn = mixTurn(wayAt(route, n), wayAt(route, n + 1), share);
  const [x, z] = [mix(a.x, b.x, share), mix(a.z, b.z, share)];
  mover.at.set(x + Math.sin(turn) * drive.shy, 0, z - Math.cos(turn) * drive.shy);
  const veer = slant * (1 - ease((drive.gone - spins) / SPIN));
  const face = wrapTurn(turn + veer - Math.atan2(aside, by) * Math.cos(veer));
  const per = 1 / Math.max(secs, 1e-3);
  const along = Math.cos(veer);
  const swing = wrapTurn(turn - drive.turn) * per;
  const twist = wrapTurn(face - mover.face) * per - swing;
  const settle = 1 - Math.exp(-secs * SWAYS.pace);
  const tip = clamp(gain * per * along * SWAYS.tip, -0.09, 0.07);
  const lean = clamp(-swing * drive.speed * along * SWAYS.lean - twist * SWAYS.twist, -0.11, 0.11);
  drive.tip += (tip - drive.tip) * settle;
  drive.lean += (lean - drive.lean) * settle;
  drive.turn = turn;
  mover.face = face;
}

const turned = new Euler();

export function swayed({ tip, lean }: Drive, { at, face }: Mover, into: Matrix4): void {
  into.makeRotationFromEuler(turned.set(lean, -face, tip, "YXZ")).setPosition(at.x, at.y, at.z);
}

import { Quaternion, Vector3 } from "three/webgpu";
import type { Effects } from "#/effects/index.ts";
import { LOTS, diceOf } from "#/rules/index.ts";
import type { Dice, Lot } from "#/rules/index.ts";
import { LOOSE, still } from "./state.ts";
import type { Group, LotState } from "./state.ts";
import { roofed } from "./yard.ts";
import type { Item, Ridge } from "./yard.ts";

type Way = "flatten" | "sink" | "topple" | "drop" | "blow";

interface Fall {
  lot: Lot;
  way: Way;
  dice: Dice;
  secs: number;
  told: number;
  face: number;
  breakAt: number;
  groups: [Group, Group];
  landed: boolean;
  down: boolean;
}

export interface Loose {
  lot: Lot;
  groups: readonly [Group, Group];
  breakAt: number;
}
export interface Echo {
  struck: (x: number, z: number, y: number, size: number, except: number) => void;
  shed: (from: Loose, count: number) => void;
}

const UP = new Vector3(0, 1, 0);
const ACROSS = new Vector3(0, 0, 1);
const GRAVITY = 17;
const FLAT = { house: 0.16, depot: 0.13 } as const;
const CAVED = { house: 0.72, depot: 0.24 } as const;
const LID = 0.1;
const SPARE = 1.5;

const wayOf = ({ kind, h, id }: Lot): Way => {
  if (kind === "house" || kind === "depot") return "flatten";
  if (kind === "gas") return "blow";
  if (kind === "rail") return "drop";
  if (kind === "high" || (kind === "office" && h > 40)) return "topple";
  return kind === "pencil" && (h > 26 || id % 2 === 0) ? "topple" : "sink";
};

const breakOf = ({ kind, h }: Lot, way: Way): number => {
  if (way === "sink") return Math.min(7, h * 0.4);
  if (way !== "topple") return 1e6;
  if (kind === "pencil") return 7.4;
  return h * (kind === "high" ? 0.34 : 0.28);
};

const bend = (share: number): number => Math.min(1, Math.max(0, share)) ** 2;
const NONE: readonly number[] = [];
const [WHOLE, LOWER, UPPER, BOTH] = [[0], [1], [2], [1, 2]] as const;

export class Falls {
  readonly #falls = new Map<number, Fall>();
  readonly #state: LotState;
  readonly #effects: Effects;
  readonly #echo: Echo;
  readonly #ridges: readonly Ridge[];
  #live = 0;

  constructor(state: LotState, effects: Effects, echo: Echo, ridgesOf: readonly Ridge[]) {
    this.#ridges = ridgesOf;
    this.#state = state;
    this.#effects = effects;
    this.#echo = echo;
  }

  clear(): void {
    this.#falls.clear();
  }

  has(lot: number): boolean {
    return this.#falls.has(lot);
  }

  down(lot: number): boolean {
    return this.#falls.get(lot)?.down ?? false;
  }

  parts(id: number, item: Item, wall: boolean): readonly number[] {
    const fall = this.#falls.get(id);
    if (!fall) return WHOLE;
    const { lot, way, down, breakAt } = fall;
    const { low, high } = item;
    if (way === "flatten") {
      if (!down) return WHOLE;
      if (!roofed(item, lot.h) || (!wall && (item.id * 7) % 10 > 3)) return NONE;
      const [x, z] = this.#ridges[id] ?? [0, 0];
      return (item.x - lot.x) * x + (item.z - lot.z) * z >= 0 ? UPPER : LOWER;
    }
    if (way === "drop") return down && low > 9.9 ? NONE : WHOLE;
    if (way === "blow") return high < 3 ? WHOLE : NONE;
    if (down) return low < 0.6 && (wall ? high > 1.5 : high < 1.5) ? LOWER : NONE;
    if (low >= breakAt - 0.05) return UPPER;
    if (high <= breakAt + 0.05) return LOWER;
    if (wall || Math.min(breakAt - low, high - breakAt) > SPARE) return BOTH;
    return low + high > breakAt * 2 ? UPPER : LOWER;
  }

  start(id: number, face: number): void {
    const fall = this.#fresh(id, face);
    this.#falls.set(id, fall);
    this.#pose(fall, 0);
    const { lot, way } = fall;
    if (way === "blow") {
      this.#blow(fall);
      return;
    }
    const wide = Math.max(lot.w, lot.d);
    this.#effects.puff({ x: lot.x, y: 2, z: lot.z, size: wide * 0.6 + 5, secs: 3 });
    this.#burst(fall, 0, way === "topple" ? fall.breakAt : 4, 20, 1.5);
    this.#echo.shed(fall, Math.min(12, 3 + lot.h * 0.14));
  }

  settle(id: number): void {
    const fall = this.#fresh(id, id * 2.4);
    this.#falls.set(id, fall);
    this.#rest(fall);
  }

  step(secs: number): boolean {
    const live = [...this.#falls.values()].filter(({ down }) => !down);
    this.#live = live.length;
    let changed = false;
    for (const fall of live) {
      fall.secs += secs;
      if (!this.#pose(fall, fall.secs)) continue;
      this.#rest(fall);
      changed = true;
    }
    return changed;
  }

  #fresh(id: number, face: number): Fall {
    const lot = LOTS[id]!;
    const way = wayOf(lot);
    return {
      lot,
      way,
      dice: diceOf(id * 131 + 7),
      secs: 0,
      told: 0,
      face,
      breakAt: breakOf(lot, way),
      groups: [still(id), still(id)],
      landed: false,
      down: false,
    };
  }

  #lean({ face }: Fall, angle: number, into: Quaternion): void {
    const axis = UP.clone().cross(new Vector3(Math.cos(face), 0, Math.sin(face)));
    into.setFromAxisAngle(axis, angle);
  }

  #pose(fall: Fall, t: number): boolean {
    const over = this.#moved(fall, t);
    this.#state.pose(fall.lot.id, fall.breakAt, fall.groups, Math.min(1, 0.25 + t * 1.6));
    return over;
  }

  #moved(fall: Fall, t: number): boolean {
    if (fall.way === "flatten") return this.#flatten(fall, t);
    if (fall.way === "sink") return this.#sink(fall, t);
    if (fall.way === "topple") return this.#topple(fall, t);
    if (fall.way === "drop") return this.#drop(fall, t);
    return t > 0.05;
  }

  #flatten(fall: Fall, t: number): boolean {
    const { lot, groups, face } = fall;
    const long = 0.5 + lot.h * 0.03;
    const share = bend(t / long);
    const [own] = groups;
    own.squash = 1 - (1 - FLAT[lot.kind === "depot" ? "depot" : "house"]) * share;
    own.at.set(lot.x + Math.cos(face) * share * 1.1, 0, lot.z + Math.sin(face) * share * 1.1);
    this.#lean(fall, share * 0.05, own.turn);
    if (t >= long && !fall.landed && !fall.down) {
      fall.landed = true;
      const wide = Math.max(lot.w, lot.d);
      this.#effects.puff({ x: lot.x, y: 1.5, z: lot.z, size: wide * 0.8 + 4 });
      this.#burst(fall, 0, 2, 26, 1.1);
    }
    return t > long + 0.05;
  }

  #cave({ lot, groups, dice }: Fall): void {
    const ridge = this.#ridges[lot.id];
    const kind = lot.kind === "depot" ? "depot" : "house";
    groups.forEach((group, n) => {
      const way = n ? 1 : -1;
      const [x, z] = ridge ?? [dice.pick([1, -1]), 0];
      const out = new Vector3(x * way, 0, z * way);
      const reach = (x ? lot.w : lot.d) * (ridge ? 0.25 : 0);
      const steep = ridge ? CAVED[kind] * dice.between(0.8, 1.15) : LID;
      group.squash = 1;
      group.turn.setFromAxisAngle(out.clone().cross(UP), steep);
      const center = out
        .clone()
        .multiplyScalar(reach)
        .setY(lot.h * 0.82);
      const rest = out.multiplyScalar(reach + dice.between(0.1, 0.9));
      rest.y = dice.between(0.9, 1.4) + (kind === "depot" ? 0.6 : 0);
      group.at.copy(rest).sub(center.applyQuaternion(group.turn));
      group.at.x += lot.x;
      group.at.z += lot.z;
    });
  }

  #sink(fall: Fall, t: number): boolean {
    const { lot, groups, breakAt, face } = fall;
    const [lower, upper] = groups;
    const crush = 0.36;
    const share = bend(t / crush);
    const after = Math.max(0, t - crush);
    lower.squash = 1 - 0.88 * share;
    const fell = breakAt * 0.88 * share + 0.5 * GRAVITY * after ** 2 + 6 * after;
    const lean = Math.min(0.2, (0.03 + (lot.id % 5) * 0.018) * (t / crush) ** 1.4);
    upper.at.set(lot.x + Math.cos(face) * lean * 9, -fell, lot.z + Math.sin(face) * lean * 9);
    this.#lean(fall, lean, upper.turn);
    this.#breathe(fall, t, 0.24);
    if (fell < lot.h - 1) return false;
    this.#effects.puff({ x: lot.x, y: 3, z: lot.z, size: Math.max(lot.w, lot.d) + 6 });
    this.#burst(fall, 0, 3, 34, 1.8);
    this.#effects.thud(lot.x, lot.z, Math.sqrt(lot.w * lot.d * lot.h) / 34);
    return true;
  }

  #topple(fall: Fall, t: number): boolean {
    const { lot, groups, breakAt, face } = fall;
    const [lower, upper] = groups;
    const [c, s] = [Math.cos(face), Math.sin(face)];
    const across = (half: number, way: number) => half / Math.max(Math.abs(way), 0.01);
    const half = Math.min(across(lot.w / 2, c), across(lot.d / 2, s)) * 0.9;
    const rest = lot.h - breakAt;
    const long = 0.75 + Math.sqrt(rest) * 0.27;
    const angle = 1.52 * Math.min(1.3, t / long) ** 2.3;
    const from = long * 0.42;
    const sunk = Math.min(breakAt - 1, t > from ? 6.5 * (t - from) ** 2 : 0);
    lower.at.set(lot.x, -sunk, lot.z);
    this.#lean(fall, Math.min(angle, 1.56), upper.turn);
    const hinge = new Vector3(c * half, breakAt, s * half);
    const foot = hinge.clone().add(new Vector3(lot.x, -sunk, lot.z));
    upper.at.copy(foot).sub(hinge.applyQuaternion(upper.turn));
    if (t > long) upper.at.y -= (t - long) * 26;
    this.#breathe(fall, t, 0.34);
    if (angle < 1.36) return false;
    if (!fall.landed) {
      fall.landed = true;
      this.#along(fall, half, rest);
    }
    return t > long + 0.42;
  }

  #along({ lot, face, dice }: Fall, half: number, rest: number): void {
    const [c, s] = [Math.cos(face), Math.sin(face)];
    const steps = Math.max(2, Math.round(rest / 13));
    const wide = Math.min(lot.w, lot.d);
    const up = { dirY: 1, spread: 1.4 };
    for (let n = 0; n < steps; n++) {
      const far = half + ((n + 0.6) / steps) * rest;
      const [x, z] = [lot.x + c * far, lot.z + s * far];
      const puff = { x, y: 3, z, size: wide * 0.8 + 6, driftX: c * 5, driftZ: s * 5 };
      this.#effects.puff(puff);
      this.#effects.rubble({ x, y: 4, z, ...up, speed: 24, count: 16, size: 1.8 });
      this.#effects.glass({ x, y: 5, z, ...up, speed: 22, count: 14, size: 1 });
      this.#echo.struck(x, z, dice.between(5, 11), wide * 0.36, lot.id);
    }
    const mid = half + rest * 0.5;
    this.#effects.thud(lot.x + c * mid, lot.z + s * mid, Math.sqrt(rest) * 0.9);
  }

  #drop(fall: Fall, t: number): boolean {
    const { lot, groups, face } = fall;
    const [own] = groups;
    const end = Math.cos(face) >= 0 ? 1 : -1;
    const [first, second] = [0.42, 0.72];
    const [one, two] = [bend(t / first), bend((t - first) / (second - first))];
    const steep = 0.33 * one * (1 - two) + 0.03 * two;
    own.at.set(lot.x, -11 * Math.sin(0.33) * one * (1 - two) - 7 * two, lot.z);
    own.turn.setFromAxisAngle(ACROSS, -end * steep);
    const x = lot.x + end * 9;
    if (t > first && !fall.landed) {
      fall.landed = true;
      this.#effects.puff({ x, y: 2, z: lot.z, size: 13 });
      const burst = { x, y: 4, z: lot.z, dirY: 1, spread: 1.4 };
      this.#effects.rubble({ ...burst, speed: 22, count: 18, size: 1.5 });
    }
    if (t < second) return false;
    this.#effects.puff({ x: lot.x - end * 6, y: 2, z: lot.z, size: 14 });
    this.#effects.thud(lot.x, lot.z, 2);
    return true;
  }

  #blow({ lot }: Fall): void {
    const { x, z } = lot;
    const e = this.#effects;
    e.flash(x, 13, z, 40);
    e.shock(x, 4, z, 40);
    e.fire({ x, y: 13, z, size: 24, secs: 1.8 });
    e.fire({ x, y: 24, z, size: 18, secs: 2.2 });
    e.puff({ x, y: 22, z, size: 26, driftY: 9, secs: 6, tone: "smoke" });
    e.rubble({ x, y: 12, z, dirY: 0.8, spread: 1.7, speed: 48, count: 40, size: 2 });
    e.sparks({ x, y: 12, z, dirY: 1, spread: 1.8, speed: 60, count: 60, size: 1.4 });
    e.scar({ x, z, size: 26, kind: "scorch" });
    e.thud(x, z, 7);
  }

  #breathe(fall: Fall, t: number, every: number): void {
    const share = Math.max(1, this.#live / 5);
    if (t < (fall.told + 1) * every * share) return;
    fall.told++;
    const { lot, dice, way, breakAt } = fall;
    const turn = dice.between(0, Math.PI * 2);
    const [dx, dz] = [Math.cos(turn), Math.sin(turn)];
    const size = Math.max(lot.w, lot.d) * 0.36 + 5;
    const at = { x: lot.x + dx * lot.w * 0.5, y: 2.5, z: lot.z + dz * lot.d * 0.5 };
    this.#effects.puff({ ...at, size, driftX: dx * 7, driftZ: dz * 7 });
    this.#burst(fall, turn, way === "topple" ? breakAt * dice.next() : 7, 9, 1.3);
    this.#echo.shed(fall, 3);
  }

  #burst({ lot, dice }: Fall, turn: number, y: number, count: number, size: number): void {
    const [dirX, dirZ] = [Math.cos(turn), Math.sin(turn)];
    const at = { x: lot.x + dirX * lot.w * 0.4, y, z: lot.z + dirZ * lot.d * 0.4, dirX, dirZ };
    const speed = dice.between(14, 24);
    this.#effects.rubble({ ...at, dirY: 0.6, spread: 1.5, speed, count, size });
    if (lot.kind === "rail" || lot.kind === "depot") return;
    this.#effects.glass({
      ...at,
      dirY: 0.4,
      spread: 1.4,
      speed: 18,
      count: count * 0.7,
      size: 0.9,
    });
  }

  #rest(fall: Fall): void {
    const { lot, way, groups, dice } = fall;
    fall.down = true;
    let loose: number = LOOSE.split;
    if (way === "flatten") {
      this.#cave(fall);
      for (let n = 0; n < 2; n++)
        this.#state.bore(lot.id, {
          x: lot.x + dice.between(-0.36, 0.36) * lot.w,
          y: lot.h * dice.between(0.75, 0.95),
          z: lot.z + dice.between(-0.36, 0.36) * lot.d,
          size: Math.min(lot.w, lot.d) * dice.between(0.14, 0.24),
        });
    } else if (way === "drop") {
      const [own] = groups;
      own.at.set(lot.x, -7, lot.z);
      own.turn.setFromAxisAngle(ACROSS, dice.between(-0.05, 0.05));
      const [x, z] = [lot.x + dice.between(-9, 9), lot.z + dice.pick([-4, 4])];
      this.#state.bore(lot.id, { x, y: 9, z, size: 2.6 });
    } else {
      fall.groups = [still(lot.id), still(lot.id)];
      loose = LOOSE.stub;
    }
    this.#state.pose(lot.id, fall.breakAt, fall.groups, 0.8, loose);
  }
}

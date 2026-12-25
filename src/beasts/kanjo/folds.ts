import type { Vector3 } from "three/webgpu";
import { score, track } from "#/cast/index.ts";

const KEPT = score("0:1 0.25:0.96 0.44:-0.18 0.7:0");
const SNAPPED = score("0:1 0.24:0.94 0.42:-0.3 0.66:0");
const GAPED = score("0:1 0.2:0.85 0.36:0");
const CUT = score("0:1 0.09:1 0.1:0 0.15:0 0.16:1 0.23:1 0.24:0 0.29:0 0.3:0.8 0.34:0.8 0.35:0");
const CAR = 8.7;
const SWIFT = 78;
const PULSE = 0.26;
const LASTS = 1.3;
const HEAVY = 5.5;
const ASIDE = 0.7;

interface Fold {
  x: number;
  z: number;
  at: number;
  deep: number;
  twist: number;
}

export interface Loll {
  yaw: number;
  pitch: number;
  roll: number;
  gape: number;
}

export class Folds {
  #all: (Fold & { age: number })[] = [];

  strike(fold: Fold): void {
    this.#all = [...this.#all.slice(-2), { ...fold, age: 0 }];
  }

  clear(): void {
    this.#all = [];
  }

  step(secs: number): void {
    for (const fold of this.#all) fold.age += secs;
    this.#all = this.#all.filter(({ age }) => age < LASTS);
  }

  bend(line: readonly Vector3[], floor: number): void {
    if (this.#all.length === 0) return;
    const before = line[0]!.clone();
    let s = 0;
    for (const at of line) {
      s += at.distanceTo(before);
      before.copy(at);
      for (const { x, z, twist, at: where, deep, age } of this.#all) {
        const off = Math.abs(s - where);
        const kink = Math.max(1 - off / CAR, s < where ? 0.32 : 0);
        const since = (age - off / SWIFT) / PULSE;
        const hop = since > 0 && since < 1 ? Math.sin(since * Math.PI) * (1 - off / 90) : 0;
        const push = deep * (track(age, KEPT) * kink + hop * 0.5);
        at.x += (x - z * twist * ASIDE) * push;
        at.y = Math.max(Math.min(at.y, floor), at.y + deep * hop * 0.45);
        at.z += (z + x * twist * ASIDE) * push;
      }
    }
  }

  get loll(): Loll {
    const sum = { yaw: 0, pitch: 0, roll: 0, gape: 0 };
    for (const { x, z, deep, twist, age } of this.#all) {
      const much = Math.min(1.35, deep / HEAVY);
      const snap = track(age, SNAPPED) * much;
      sum.pitch -= x * snap * 0.55;
      sum.yaw += (z * 0.8 + twist * 0.3) * snap;
      sum.roll += (z * 0.6 + twist * 0.4) * snap;
      sum.gape += track(age, GAPED) * much * 0.7;
    }
    return sum;
  }

  dark(car: number): number {
    let most = 0;
    for (const { at, deep, age } of this.#all) {
      const off = Math.max(0, Math.abs(car - at / CAR) - 0.6);
      if (off > deep * 0.6) continue;
      const since = age - off * 0.07;
      if (since >= 0) most = Math.max(most, track(since, CUT));
    }
    return most;
  }
}

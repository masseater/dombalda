import { Group } from "three/webgpu";
import { clamp, mix, TAU } from "#/math.ts";
import { Flock, SOUPS, Stance } from "#/flock/index.ts";
import { ball, joined, placed, skin } from "#/mold/index.ts";
import type { Cast, Coat } from "#/mold/index.ts";
import { diceOf } from "#/rules/index.ts";
import type { Side } from "#/rules/index.ts";

const RESIN: Coat = { raw: [1, 1, 1], done: [1, 1, 1], shine: -1.5 };
const RATE = 13;

interface Pose {
  round: number;
  high: number;
  flare: number;
  spike: number;
  loose: number;
}

const POSES: readonly Pose[] = [
  { round: 0.42, high: 0.55, flare: 0.12, spike: 0.35, loose: 0 },
  { round: 0.62, high: 0.8, flare: 0.3, spike: 0.8, loose: 0 },
  { round: 0.8, high: 0.72, flare: 0.44, spike: 1.05, loose: 0.22 },
  { round: 0.93, high: 0.42, flare: 0.5, spike: 0.85, loose: 0.5 },
  { round: 1.02, high: 0.16, flare: 0.4, spike: 0.3, loose: 0.62 },
];

function crown(pose: Pose, seed: number): Cast {
  const dice = diceOf(seed);
  const count = 9;
  const talls = Array.from({ length: count }, () => dice.between(0.55, 1.15));
  const peak = (a: number) => {
    const at = ((((a / TAU) % 1) + 1) % 1) * count;
    const near = Math.round(at) % count;
    const off = Math.abs(at - Math.round(at)) * 2;
    return talls[near]! * (1 - off) ** 1.8;
  };
  const wall = skin({
    across: 108,
    along: 16,
    loop: true,
    shape: (u, v) => {
      const a = -u * TAU;
      const up = 1 - Math.abs(v - 0.5) * 2;
      const outer = v < 0.5 ? 1 : -1;
      const tall = pose.high * (0.35 + 0.65 * peak(a) * pose.spike);
      const thick = 0.075 * (1 - up * 0.45) + (up < 0.2 ? (0.2 - up) * 0.9 : 0);
      const r = pose.round + pose.flare * up ** 1.7 + outer * thick;
      return [Math.cos(a) * r, up * tall - 0.05, Math.sin(a) * r];
    },
    coat: () => RESIN,
  });
  const tips = talls.map((tall, at) => {
    const a = (at / count) * TAU;
    const up = pose.high * (0.35 + 0.65 * tall * pose.spike) + pose.loose * tall;
    const r = pose.round + pose.flare * (1 + pose.loose * 0.9);
    return placed(
      ball(0.07 + 0.06 * tall, () => RESIN, 10),
      {
        at: [Math.cos(a) * r, up, Math.sin(a) * r],
        size: [1, 1 + pose.loose * 0.4, 1],
      },
    );
  });
  return joined([wall, ...tips]);
}

interface Splash {
  x: number;
  z: number;
  size: number;
  side: Side;
  born: number;
  turn: number;
}

interface Drop {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  side: Side;
  born: number;
}

export class Splashes {
  readonly root = new Group();
  readonly #poses = POSES.map((pose) => new Flock(crown(pose, 7), 26, SOUPS));
  readonly #drops = new Flock(
    ball(1, () => RESIN, 12),
    220,
    SOUPS,
  );
  #splashes: Splash[] = [];
  #flying: Drop[] = [];
  readonly #dice = diceOf(99);
  readonly #stance = new Stance();

  constructor() {
    this.root.add(...this.#poses.map((flock) => flock.mesh), this.#drops.mesh);
  }

  burst(x: number, z: number, size: number, side: Side, clock: number, drops = 7): void {
    this.#splashes.push({ x, z, size, side, born: clock, turn: this.#dice.next() * TAU });
    if (this.#splashes.length > 40) this.#splashes.shift();
    for (let at = 0; at < drops; at++) {
      const a = this.#dice.next() * TAU;
      const out = this.#dice.between(1.2, 3.4) * size ** 0.6;
      this.#flying.push({
        x: x + Math.cos(a) * size * 0.4,
        y: 0.2,
        z: z + Math.sin(a) * size * 0.4,
        vx: Math.cos(a) * out,
        vy: this.#dice.between(5, 9.5) * size ** 0.4,
        vz: Math.sin(a) * out,
        size: this.#dice.between(0.09, 0.2) * size ** 0.4,
        side,
        born: clock,
      });
    }
    if (this.#flying.length > 220) this.#flying.splice(0, this.#flying.length - 220);
  }

  draw(clock: number): void {
    for (const flock of this.#poses) flock.begin();
    this.#splashes = this.#splashes.filter((splash) => clock - splash.born < POSES.length / RATE);
    for (const splash of this.#splashes) {
      const step = clamp(Math.floor((clock - splash.born) * RATE), 0, POSES.length - 1);
      this.#stance.at(splash.x, 0, splash.z).turn(splash.turn);
      this.#stance.size(splash.size, mix(splash.size, 1.4, 0.45), splash.size);
      this.#poses[step]!.add(this.#stance.matrix, splash.side);
    }
    for (const flock of this.#poses) flock.end();
    this.#drops.begin();
    const held = Math.floor(clock * 20) / 20;
    this.#flying = this.#flying.filter((drop) => {
      const age = Math.max(0, held - drop.born);
      const y = drop.y + drop.vy * age - 13 * age * age;
      if (y < -0.2) return false;
      this.#stance.at(drop.x + drop.vx * age, y, drop.z + drop.vz * age).size(drop.size);
      this.#drops.add(this.#stance.matrix, drop.side);
      return true;
    });
    this.#drops.end();
  }
}

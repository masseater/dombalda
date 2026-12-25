import { Group, Vector3 } from "three/webgpu";
import { clamp, mix, TAU } from "#/math.ts";
import { Flock, Stance } from "#/flock/index.ts";
import {
  ball,
  cotton,
  graded,
  joined,
  kneaded,
  lathe,
  marbled,
  mottle,
  placed,
  plain,
  RESIN,
  sheet,
  toasted,
} from "#/mold/index.ts";
import type { Cast, Coat } from "#/mold/index.ts";
import { diceOf } from "#/rules/index.ts";
import type { Camp } from "#/rules/index.ts";
import { crumb, flake } from "./sculpts.ts";

const lump = (rough: number, coat: (share: number) => Coat, fine = 9): Cast =>
  kneaded(
    ball(1, (_, __, [x, y, z]) => coat(mottle(x * 3, y * 3, z * 3)), fine),
    ([x, y, z], [nx, ny, nz]) => {
      const off = (mottle(x * 2.3 + 7, y * 2.3, z * 2.3) - 0.5) * rough;
      return [x + nx * off, y + ny * off, z + nz * off];
    },
  );

export function leekRing(thick = 0.34): Cast {
  const hoop = (inner: number, outer: number, rim: number, pale: number) =>
    lathe(
      [
        [inner, -thick],
        [inner, thick],
        [(inner + outer) / 2, thick * 1.12],
        [outer, thick],
        [outer, -thick],
        [(inner + outer) / 2, -thick * 1.12],
        [inner, -thick],
      ],
      (_, v) => graded(pale, rim, clamp((v - 0.42) * 5, 0, 1), 1.3),
      22,
      2,
    );
  return joined([
    hoop(0.72, 1, 0x3d8b3a, 0xcfe39a),
    hoop(0.38, 0.6, 0x8fbf55, 0xe6efbe),
    hoop(0.1, 0.27, 0xb9d67c, 0xf3f6d8),
  ]);
}

function trefoil(): Cast {
  return joined(
    [-0.95, 0, 0.95].map((turn) =>
      placed(
        sheet(
          0.03,
          (u, v) => {
            const wide = Math.sin(clamp(v * 1.04, 0, 1) * Math.PI) ** 0.7 * 0.44;
            const nick = 1 + Math.sin(v * 40) * 0.05;
            return [
              0.12 + v,
              0.1 * Math.sin(v * 3) + Math.abs(u - 0.5) * 0.22,
              (u - 0.5) * 2 * wide * nick,
            ];
          },
          (u, v) => graded(0x2f7d33, 0x8cc152, Math.abs(u - 0.5) < 0.05 ? 1 : v * 0.35, 1.1),
          8,
          10,
        ),
        { turn: [0, turn, 0] },
      ),
    ),
  );
}

const CASTS = {
  drop: () =>
    lathe(
      [
        [0, 1],
        [0.6, 0.86],
        [1, 0.3],
        [0.86, -0.3],
        [0.4, -0.9],
        [0, -1.5],
      ],
      () => RESIN,
      10,
      2,
    ),
  crumb: () => crumb(1, 3),
  leek: () => leekRing(),
  curd: () => lump(0.7, (share) => graded(0xe9dcc2, 0xfffdf6, share + 0.3, 0.9)),
  flake: () => flake(5),
  shred: () =>
    sheet(
      0.08,
      (u, v) => [(v - 0.5) * 2, Math.sin(v * 7) * 0.24, (u - 0.5) * 1.1],
      (u, v) => marbled(u, v),
      5,
      8,
    ),
  dough: () =>
    placed(
      lump(0.3, () => plain(0xfdf9ee, 1.2), 10),
      { size: [1.5, 0.72, 0.8] },
    ),
  crisp: () =>
    sheet(
      0.1,
      (u, v) => [(v - 0.5) * 2, 0.45 * (1 - (v * 2 - 1) ** 2 * (0.6 + u * 0.4)), (u - 0.5) * 1.7],
      (_, v, at) => ({ ...toasted(at, 0.5 + v * 0.3), raw: toasted(at, 0.6).done }),
      7,
      7,
    ),
  sand: () => lump(0.8, (share) => graded(0x9c7a45, 0xe3c88f, share * 1.2, 0.5), 8),
  leaf: () => trefoil(),
  spore: () => cotton(1, 4, 0xb98a5a, 0xf0dcb2),
  puff: () => cotton(1, 9),
  bubble: () => ball(1, (_, v) => graded(0xe8dfc8, 0xffffff, v * 1.4, 2.2), 12),
  miso: () => lump(0.6, (share) => graded(0x5c5a26, 0xa39443, share, 1.6)),
  shell: () =>
    sheet(
      0.12,
      (u, v) => [(v - 0.5) * 2, 0.3 * (1 - (v * 2 - 1) ** 2), (u - 0.5) * 1.8],
      (u, v) => graded(0xb8300d, 0xf0702a, mottle(u * 6, v * 6) * 1.2, 1.6),
      6,
      6,
    ),
  pouch: () =>
    sheet(
      0.12,
      (u, v) => [(v - 0.5) * 2, Math.sin(v * 5 + u * 3) * 0.24, (u - 0.5) * 1.5],
      (u, v) => graded(0xb87425, 0xf2cb7d, mottle(u * 5, v * 5) * 1.3, 0.8),
      6,
      6,
    ),
  foil: () =>
    sheet(
      0.05,
      (u, v) => [(v - 0.5) * 2, mottle(u * 4, v * 4) * 0.6, (u - 0.5) * 1.7],
      () => plain(0xb9b7ac, 2.2),
      6,
      6,
    ),
  bouillon: () => lump(0.9, (share) => graded(0x7a3512, 0xc98a45, share, 1)),
} satisfies Record<string, () => Cast>;

export type Bit = keyof typeof CASTS;

type Span = readonly [number, number];

export interface Fling {
  x: number;
  z: number;
  side: Camp;
  y?: number;
  from?: number;
  face?: number;
  wide?: number;
  out: Span;
  up: Span;
  size: Span;
  rest?: number;
  done?: number;
}

interface Flying {
  bit: Bit;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  spin: number;
  turn: number;
  side: Camp;
  done: number;
  born: number;
  lands: number;
  rest: number;
  wet: boolean;
}

const FALL = 26;
const RATE = 18;
const MOST: Partial<Record<Bit, number>> = { drop: 220 };
const FEW = 72;
const AXIS = new Vector3(0.8, 0, 0.6);

type Stir = (x: number, z: number, size: number, power: number) => void;

export class Bits {
  readonly root = new Group();
  readonly #flocks = new Map<Bit, Flock>();
  readonly #dice = diceOf(77);
  readonly #stance = new Stance();
  readonly #ripple: Stir;
  #flying: Flying[] = [];

  constructor(ripple: Stir) {
    this.#ripple = ripple;
  }

  *furnish(): Generator<void> {
    for (const bit of Object.keys(CASTS) as Bit[]) {
      const flock = new Flock(CASTS[bit](), MOST[bit] ?? FEW);
      this.#flocks.set(bit, flock);
      this.root.add(flock.mesh);
      yield;
    }
  }

  renew(): void {
    this.#flying = [];
  }

  fling(bit: Bit, count: number, clock: number, spec: Fling): void {
    const dice = this.#dice;
    const { x, z, y = 0.2, from = 0, face = 0, wide = Math.PI, side, rest = 0, done = 0 } = spec;
    for (let at = 0; at < count; at++) {
      const turn = face + mix(-wide, wide, (at + dice.next()) / count);
      const out = dice.between(...spec.out);
      const vy = dice.between(...spec.up);
      this.#flying.push({
        bit,
        x: x + Math.cos(turn) * from,
        y,
        z: z + Math.sin(turn) * from,
        vx: Math.cos(turn) * out,
        vy,
        vz: Math.sin(turn) * out,
        size: dice.between(...spec.size),
        spin: dice.between(-9, 9),
        turn: dice.next() * TAU,
        side,
        done,
        born: clock,
        lands: (vy + Math.sqrt(vy * vy + 2 * FALL * y)) / FALL,
        rest: rest * dice.between(0.7, 1.3),
        wet: false,
      });
    }
  }

  draw(clock: number): void {
    for (const flock of this.#flocks.values()) flock.begin();
    const now = Math.floor(clock * RATE) / RATE;
    this.#flying = this.#flying.filter((bit) => {
      const age = Math.max(0, now - bit.born);
      const air = Math.min(age, bit.lands);
      const soaked = age - bit.lands;
      if (soaked > bit.rest + 0.22) return false;
      const x = bit.x + bit.vx * air;
      const z = bit.z + bit.vz * air;
      if (soaked >= 0 && !bit.wet) {
        bit.wet = true;
        if (bit.size > 0.13) this.#ripple(x, z, bit.size * 4.5, 0.12);
      }
      const sunk = clamp((soaked - bit.rest) / 0.22, 0, 1);
      const y =
        soaked < 0 ? bit.y + bit.vy * air - (FALL / 2) * air * air : 0.04 - sunk * bit.size * 1.6;
      const { size } = bit;
      this.#stance.at(x, y, z);
      if (bit.bit === "drop")
        this.#stance
          .along(bit.vx, bit.vy - FALL * air + 0.01, bit.vz)
          .size(size * 1.75, size * 0.8, size * 0.8);
      else
        this.#stance
          .turn(bit.turn)
          .turn(bit.spin * air, AXIS)
          .size(size);
      this.#flocks.get(bit.bit)?.add(this.#stance.matrix, bit.side, bit.done);
      return true;
    });
    for (const flock of this.#flocks.values()) flock.end();
  }
}

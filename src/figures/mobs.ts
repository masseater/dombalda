import { Group } from "three/webgpu";
import { clamp, mix, mixTurn, TAU } from "#/math.ts";
import { mixPaint, paintOf } from "#/gloss/index.ts";
import { ball, joined, mottle, placed, skin, tube } from "#/mold/index.ts";
import type { Cast, Coat } from "#/mold/index.ts";
import { diceOf } from "#/rules/index.ts";
import type { MobState } from "#/rules/index.ts";
import { Flock, Stance } from "#/flock/index.ts";

const CLOTH: Coat = { raw: [1, 1, 1], done: [1, 1, 1], shine: 0.12, dyed: 1 };
const WOOD: Coat = { raw: paintOf(0xdcb878), done: paintOf(0xdcb878), shine: 0.4 };

function pennant(pole: number, wide: number, high: number): Cast {
  const cloth = skin({
    across: 8,
    along: 3,
    shape: (u, v) => [-u * wide, pole - v * high, Math.sin(u * 4.4) * 0.09 * (0.3 + u)],
    coat: () => CLOTH,
  });
  return joined([
    tube(
      (v) => [0, v * (pole + 0.12), 0],
      () => 0.045,
      () => WOOD,
      6,
      2,
    ),
    cloth,
  ]);
}

function ballCast(): Cast {
  const glazed = (u: number, v: number) =>
    clamp((v - 0.75 - Math.sin(u * TAU * 5) * 0.05 - Math.sin(u * TAU * 3 + 1) * 0.05) * 26, 0, 1);
  return skin({
    across: 40,
    along: 24,
    loop: true,
    shape: (u, v) => {
      const a = -u * TAU;
      const b = (v - 0.5) * Math.PI;
      const flat = Math.cos(b);
      const lump = mottle(Math.cos(a) * flat * 2.4, Math.sin(b) * 2.4, Math.sin(a) * flat * 2.4);
      const r = 0.72 + (lump - 0.5) * 0.2 + glazed(u, v) * 0.07;
      return [Math.cos(a) * flat * r, Math.sin(b) * r * 0.92 + 0.2, Math.sin(a) * flat * r];
    },
    coat: (u, v, [x, y, z]) => {
      const spot = clamp((mottle(x * 7, y * 7, z * 7) - 0.68) * 7, 0, 1);
      const sauce = glazed(u, v);
      return {
        raw: mixPaint(paintOf(0xd98f7c), paintOf(0x6f9a4a), spot),
        done: mixPaint(
          mixPaint(paintOf(0xb87446), paintOf(0x7d4422), v * 0.8),
          paintOf(0x5d8338),
          spot,
        ),
        shine: mix(0.95, 1.9, sauce),
        dyed: sauce,
      };
    },
  });
}

function eggCast(): Cast {
  const yolk = clampRing(0.46);
  const top = skin({
    across: 28,
    along: 12,
    loop: true,
    shape: (u, v) => {
      const a = u * TAU;
      const r = 1 - v;
      const dome = r < 0.5 ? 0.26 * Math.cos((r / 0.5) * Math.PI * 0.5) : (1 - r) * 0.08;
      return [
        Math.cos(a) * r * 1.18 * mix(1.08, 0.94, (Math.cos(a) + 1) / 2),
        0.5 + dome,
        Math.sin(a) * r * 0.92,
      ];
    },
    coat: (_, v) => yolk(1 - v),
  });
  const shell = skin({
    across: 28,
    along: 10,
    loop: true,
    shape: (u, v) => {
      const a = -u * TAU;
      const b = (v - 1) * Math.PI * 0.5;
      const r = Math.cos(b);
      return [
        Math.cos(a) * r * 1.18 * mix(1.08, 0.94, (Math.cos(a) + 1) / 2),
        0.5 + Math.sin(b) * 0.95,
        Math.sin(a) * r * 0.92,
      ];
    },
    coat: () => ({ raw: paintOf(0xfaf3e4), done: paintOf(0xd8a568), shine: 1.1 }),
  });
  return joined([
    top,
    shell,
    placed(pennant(1.5, 1, 0.66), { at: [-0.92, 0.42, 0], turn: [0, 0, 0.18] }),
  ]);
}

function clampRing(edge: number): (r: number) => Coat {
  return (r) => {
    const yolk = r < edge;
    return {
      raw: yolk ? paintOf(0xf08a1c) : paintOf(0xfdf8ec),
      done: yolk ? paintOf(0xf3a21f) : paintOf(0xf2e3c8),
      shine: yolk ? 1.4 : 1,
    };
  };
}

function akuCast(): Cast {
  const dice = diceOf(41);
  const bubble = (size: number) =>
    ball(
      size,
      (_, v) => {
        const paint = mixPaint(paintOf(0x9c8a63), paintOf(0xe9dfc2), v);
        return { raw: paint, done: paint, shine: 1.2 };
      },
      14,
    );
  return joined(
    Array.from({ length: 44 }, (_, at) => {
      const share = at / 44;
      const a = at * 2.4;
      const r = Math.sqrt(1 - share) * 2.9;
      return placed(bubble(dice.between(0.5, 1.15)), {
        at: [Math.cos(a) * r, share * 3.1, Math.sin(a) * r],
      });
    }),
  );
}

interface Trace {
  x: number;
  z: number;
  face: number;
  swings: number;
  hop: number;
  hp: number;
  flash: number;
  born: number;
  seen: number;
}

export class Mobs {
  readonly root = new Group();
  readonly #flocks = {
    ball: new Flock(ballCast(), 96),
    egg: new Flock(eggCast(), 40),
    aku: new Flock(akuCast(), 1),
  };
  readonly #traces = new Map<number, Trace>();
  readonly #stance = new Stance();

  constructor() {
    this.root.add(...Object.values(this.#flocks).map((flock) => flock.mesh));
  }

  draw(mobs: readonly MobState[], clock: number, secs: number): void {
    for (const flock of Object.values(this.#flocks)) flock.begin();
    for (const mob of mobs) {
      let trace = this.#traces.get(mob.id);
      if (!trace) {
        trace = {
          x: mob.x,
          z: mob.z,
          face: mob.side === 0 ? 0 : Math.PI,
          swings: mob.swings,
          hop: 0,
          hp: mob.hp,
          flash: 0,
          born: clock,
          seen: clock,
        };
        this.#traces.set(mob.id, trace);
      }
      const dx = mob.x - trace.x;
      const dz = mob.z - trace.z;
      if (dx * dx + dz * dz > 0.0009)
        trace.face = mixTurn(trace.face, Math.atan2(dz, dx), Math.min(1, secs * 8));
      if (mob.swings !== trace.swings) trace.hop = 1;
      if (mob.hp < trace.hp - 0.001) trace.flash = 1;
      trace.x = mob.x;
      trace.z = mob.z;
      trace.swings = mob.swings;
      trace.hp = mob.hp;
      trace.seen = clock;
      trace.hop = Math.max(0, trace.hop - secs * 4);
      trace.flash = Math.max(0, trace.flash - secs * 9);
      const rise = clamp((clock - trace.born) * 2.4, 0, 1);
      const leap = Math.sin(trace.hop * Math.PI);
      this.#stance.at(
        mob.x + Math.cos(trace.face) * leap * 0.5,
        Math.sin(clock * 3 + mob.id * 1.9) * 0.08 - (1 - rise) * 2.6 + leap * 0.35,
        mob.z + Math.sin(trace.face) * leap * 0.5,
      );
      this.#stance.turn(-trace.face + Math.sin(clock * 1.6 + mob.id * 2.7) * 0.12);
      const squash = trace.flash * 0.16;
      this.#stance.size(1 + squash, 1 - squash, 1 + squash);
      this.#flocks[mob.mob].add(
        this.#stance.matrix,
        mob.side,
        clamp((clock - trace.born) / 14, 0, 1),
        trace.flash,
      );
    }
    for (const flock of Object.values(this.#flocks)) flock.end();
    if (this.#traces.size > 160)
      for (const [id, trace] of this.#traces) if (clock - trace.seen > 2) this.#traces.delete(id);
  }
}

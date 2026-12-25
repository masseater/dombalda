import { Group } from "three/webgpu";
import { clamp, mix, mixTurn, TAU } from "#/math.ts";
import { mixPaint, paintOf } from "#/gloss/index.ts";
import { joined, kneaded, lathe, mottle, placed, skin, strand, tube, CLOTH } from "#/mold/index.ts";
import type { Cast, Coat, Point } from "#/mold/index.ts";
import { diceOf } from "#/rules/index.ts";
import type { MobState } from "#/rules/index.ts";
import { Flock, Stance } from "#/flock/index.ts";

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

const AKU_FRAMES = 3;

interface Bubble {
  at: Point;
  size: number;
  beat: number;
}

function bubblesOn({ points }: Cast, count: number, seed: number): Bubble[] {
  const dice = diceOf(seed);
  const bubbles: Bubble[] = [];
  for (let tries = 0; tries < count * 9 && bubbles.length < count; tries++) {
    const from = Math.floor((dice.next() * points.length) / 3) * 3;
    const at: Point = [points[from]!, points[from + 1]!, points[from + 2]!];
    const size = 0.28 + 0.62 * (1 - bubbles.length / count) ** 2.6;
    const clear = bubbles.every(
      (each) =>
        Math.hypot(each.at[0] - at[0], each.at[1] - at[1], each.at[2] - at[2]) >
        (each.size + size) * 0.62,
    );
    if (clear) bubbles.push({ at, size, beat: dice.next() * TAU });
  }
  return bubbles;
}

function bubbled(form: Cast, bubbles: readonly Bubble[], frame: number): Cast {
  const { points } = form;
  const spots = points.length / 3;
  const outs = new Float32Array(spots);
  const tops = new Float32Array(spots);
  for (const { at, size, beat } of bubbles) {
    const reach = (size * (1.24 + Math.sin(beat + (frame / AKU_FRAMES) * TAU) * 0.15)) ** 2;
    for (let spot = 0; spot < spots; spot++) {
      const dx = points[spot * 3]! - at[0];
      const dy = points[spot * 3 + 1]! - at[1];
      const dz = points[spot * 3 + 2]! - at[2];
      const share = 1 - (dx * dx + dy * dy + dz * dz) / reach;
      if (share <= 0) continue;
      const out = share ** 0.8 * size;
      if (out <= outs[spot]!) continue;
      outs[spot] = out;
      tops[spot] = share;
    }
  }
  let next = 0;
  const cast = kneaded(form, ([x, y, z], [nx, ny, nz]) => {
    const out = outs[next++]!;
    return [x + nx * out, y + ny * out, z + nz * out];
  });
  const raws = new Float32Array(spots * 4);
  tops.forEach((top, spot) => {
    const pale = mixPaint(paintOf(0xc4a972), paintOf(0xfbf3de), clamp(top * 1.6 - 0.5, 0, 1));
    raws.set(mixPaint(paintOf(0x75592d), pale, clamp(top * 2.8, 0, 1)), spot * 4);
    raws[spot * 4 + 3] = 1.15;
  });
  const dones = raws.map((each, at) => (at % 4 === 3 ? 0 : each));
  return { ...cast, raws, dones };
}

function akuForm(): Cast {
  const bent = ([x, y, z]: Point): Point => [x + Math.max(0, y - 1) ** 1.7 * 0.24, y, z];
  const body = lathe(
    [
      [3.5, -0.4],
      [3.1, 0.16],
      [2.35, 0.7],
      [2, 1.6],
      [1.95, 2.5],
      [1.6, 3.4],
      [0.9, 4],
      [0, 4.2],
    ],
    () => WOOD,
    108,
    11,
    (a, v) => 1 + Math.sin(a * 3 + 1) * 0.09 * (1 - v) + Math.sin(a * 5) * 0.05 * (1 - v),
  );
  const arm = (way: number) =>
    strand(
      [
        [0.2, 2.5, way * 1.6],
        [0.9, 2.9, way * 2.5],
        [2, 2.4, way * 2.9],
        [2.8, 1.3, way * 2.5],
      ],
      (v) => mix(0.85, 0.3, v),
      () => WOOD,
      34,
      46,
    );
  return joined([kneaded(body, bent), arm(1), arm(-1)]);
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
  readonly #flocks: Record<MobState["mob"], Flock[]> = {
    ball: [new Flock(ballCast(), 96)],
    egg: [new Flock(eggCast(), 40)],
    aku: [],
  };
  #all: readonly Flock[] = Object.values(this.#flocks).flat();
  readonly #traces = new Map<number, Trace>();
  readonly #stance = new Stance();

  constructor() {
    this.root.add(...this.#all.map((flock) => flock.mesh));
  }

  *furnish(): Generator<void> {
    const form = akuForm();
    const bubbles = bubblesOn(form, 150, 41);
    for (let frame = 0; frame < AKU_FRAMES; frame++) {
      const flock = new Flock(bubbled(form, bubbles, frame), 1);
      this.#flocks.aku.push(flock);
      this.#all = Object.values(this.#flocks).flat();
      this.root.add(flock.mesh);
      yield;
    }
  }

  renew(): void {
    this.#traces.clear();
  }

  draw(mobs: readonly MobState[], clock: number, secs: number): void {
    for (const flock of this.#all) flock.begin();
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
      const frames = this.#flocks[mob.mob];
      frames[Math.floor(clock * 5) % frames.length]?.add(
        this.#stance.matrix,
        mob.side,
        clamp((clock - trace.born) / 14, 0, 1),
        trace.flash,
      );
    }
    for (const flock of this.#all) flock.end();
    if (this.#traces.size > 160)
      for (const [id, trace] of this.#traces) if (clock - trace.seen > 2) this.#traces.delete(id);
  }
}

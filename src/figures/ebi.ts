import { Group } from "three/webgpu";
import { chase, clamp, mix, TAU } from "#/math.ts";
import { mixPaint, paintOf } from "#/gloss/index.ts";
import type { Paint } from "#/gloss/index.ts";
import { kitOf } from "#/heroes/index.ts";
import { ball, joined, placed, skin, tube } from "#/mold/index.ts";
import type { Cast, Coat, Point } from "#/mold/index.ts";
import type { HeroState, Side } from "#/rules/index.ts";
import { Figure, mould } from "./figure.ts";
import { headband } from "./headband.ts";

const HALF = 2.4;
const RAW_SHELL = paintOf(0xa9b3a6);
const RAW_STRIPE = paintOf(0x4a4438);
const RAW_BELLY = paintOf(0xd7d8c2);
const DONE_SHELL = paintOf(0xfff0dc);
const DONE_STRIPE = paintOf(0xe8431a);
const DONE_BELLY = paintOf(0xffe3c6);
const BEAD: Coat = { raw: [0.012, 0.012, 0.012], done: [0.012, 0.01, 0.01], shine: 1.6 };
const TAIL = -2.45;
const NOSE = 2.35;
const PLATE = 0.46;
const NECK = 0.62;

const SPINE: readonly (readonly [number, number])[] = [
  [TAIL, 0.16],
  [-2.15, 0.3],
  [-1.6, 0.42],
  [-0.9, 0.53],
  [-0.1, 0.62],
  [NECK, 0.68],
  [1.15, 0.68],
  [1.65, 0.55],
  [2.05, 0.34],
  [NOSE, 0.06],
];

function girth(y: number): number {
  for (let at = 0; at < SPINE.length - 1; at++) {
    const [y0, r0] = SPINE[at]!;
    const [y1, r1] = SPINE[at + 1]!;
    if (y > y1) continue;
    const s = clamp((y - y0) / (y1 - y0), 0, 1);
    return mix(r0, r1, s * s * (3 - 2 * s));
  }
  return 0.05;
}

function plateAt(y: number): number {
  if (y > NECK || y < -2.2) return -1;
  const part = (NECK - y) / PLATE;
  return part - Math.floor(part);
}

function shell(angle: number, y: number): Coat {
  const back = -Math.cos(angle);
  const plate = plateAt(y);
  const belly = clamp(0.1 - back * 1.8, 0, 1);
  const saddle = clamp((back + 0.25) * 2.4, 0, 1);
  const band =
    plate >= 0
      ? clamp((plate - 0.42) * 9, 0, 1) * clamp((0.98 - plate) * 14, 0, 1)
      : y > NECK
        ? clamp(Math.sin((y - NECK) * 7.4) * 2.2 + 0.7, 0, 1)
        : 1;
  const freckle = Math.sin(angle * 13 + y * 31) * Math.sin(angle * 7 - y * 43) > 0.6 ? 0.22 : 0;
  const tone = (body: Paint, stripe: Paint, under: Paint) =>
    mixPaint(mixPaint(body, stripe, clamp(band * saddle + freckle, 0, 1)), under, belly);
  return {
    raw: tone(RAW_SHELL, RAW_STRIPE, RAW_BELLY),
    done: tone(DONE_SHELL, DONE_STRIPE, DONE_BELLY),
    shine: 1.05,
  };
}

function bodyShape(u: number, v: number): Point {
  const y = mix(TAIL, NOSE, v);
  const angle = -u * TAU;
  const plate = plateAt(y);
  const r = girth(y) * (plate >= 0 ? 1 + plate ** 2 * 0.13 : y > NECK ? 1.09 : 1);
  return [Math.cos(angle) * r * 1.06, y, Math.sin(angle) * r * 0.94];
}

function petal(long: number, wide: number, coat: (v: number) => Coat): Cast {
  return skin({
    across: 8,
    along: 10,
    shape: (u, v) => {
      const half = Math.sin(Math.min(1, v * 1.25) ** 0.7 * Math.PI * 0.78) * wide;
      const side = (u - 0.5) * 2;
      return [0.09 * (1 - side * side) - v * v * 0.24, -v * long, side * half];
    },
    coat: (_, v) => coat(v),
  });
}

function fan(): Cast {
  const coat = (v: number): Coat => ({
    raw: mixPaint(paintOf(0x5b6a5e), paintOf(0xe0bb4c), clamp((v - 0.62) * 4, 0, 1)),
    done: mixPaint(paintOf(0xffb27a), paintOf(0xd32a0c), clamp((v - 0.24) * 2.2, 0, 1)),
    shine: 1.2,
  });
  return joined(
    [-1.1, -0.55, 0, 0.55, 1.1].map((turn) =>
      placed(petal(1.5 - Math.abs(turn) * 0.16, 0.4, coat), {
        at: [-0.04 - Math.abs(turn) * 0.05, TAIL + 0.16, turn * 0.12],
        turn: [turn * 0.96, 0, 0],
      }),
    ),
  );
}

function legs(): Cast {
  const coat = (): Coat => ({ raw: paintOf(0xaebcb0), done: paintOf(0xf58a55), shine: 0.9 });
  const parts: Cast[] = [];
  for (let at = 0; at < 5; at++)
    for (const side of [-1, 1]) {
      const y = -1.75 + at * PLATE;
      parts.push(
        placed(petal(0.5, 0.13, coat), {
          at: [girth(y) * 0.9, y, side * 0.2],
          turn: [side * -0.3, 0, 1.9],
        }),
      );
    }
  for (let at = 0; at < 4; at++)
    for (const side of [-1, 1]) {
      const y = 0.8 + at * 0.26;
      parts.push(
        tube(
          (v) => [
            girth(y) * 0.8 + Math.sin(v * 2.2) * 0.46,
            y + v * 0.4,
            side * (0.24 + Math.sin(v * Math.PI) * 0.6 + v * 0.3),
          ],
          (v) => 0.07 * (1 - v * 0.7),
          coat,
          6,
          8,
        ),
      );
    }
  return joined(parts);
}

function feelers(): Cast {
  const coat = (): Coat => ({ raw: paintOf(0x8a5b44), done: paintOf(0xe2380f), shine: 1 });
  const parts: Cast[] = [];
  for (const side of [-1, 1]) {
    parts.push(
      tube(
        (v) => [
          0.05 - Math.sin(v * 2.6) * 1.25,
          2.0 + Math.sin(v * 2.9) * 1.35 - v * v * 3.1,
          side * (0.18 + v * 1.9),
        ],
        (v) => 0.065 * (1 - v * 0.7),
        coat,
        6,
        26,
      ),
      tube(
        (v) => [0.16 + v * 0.42, 2.1 + v * 0.8 - v * v * 0.2, side * (0.12 + v * 0.42)],
        (v) => 0.05 * (1 - v * 0.7),
        coat,
        5,
        8,
      ),
      placed(
        ball(0.19, () => BEAD, 14),
        { at: [-0.12, 1.78, side * 0.55] },
      ),
      tube(
        (v) => [-0.06, 1.6 + v * 0.16, side * (0.3 + v * 0.2)],
        () => 0.07,
        coat,
        6,
        3,
      ),
    );
  }
  parts.push(
    tube(
      (v) => [-0.5 + v * 0.06, 1.4 + v * 1.35, 0],
      (v) => 0.12 * (1 - v) + 0.015,
      coat,
      6,
      8,
    ),
  );
  return joined(parts);
}

function ebiCast(): Cast {
  const body = skin({
    across: 30,
    along: 110,
    loop: true,
    shape: bodyShape,
    coat: (u, v) => shell(-u * TAU, mix(TAIL, NOSE, v)),
  });
  return joined([
    body,
    fan(),
    legs(),
    feelers(),
    headband(1.24, () => 0.73, Math.PI, { out: 0.42, fall: 1.15 }),
  ]);
}

const MOULD = mould(ebiCast, { size: 1.06, float: 0.42, depth: 4.6, pivot: 0 });

export class Ebi extends Figure {
  readonly #lean = new Group();
  #curl = 0.2;
  #sway = 0;
  #roll = 0;

  constructor(side: Side) {
    super(side, MOULD);
    this.body.rotation.z = -Math.PI / 2;
    this.#lean.add(this.body);
    this.root.add(this.#lean);
  }

  protected override act(hero: HeroState, since: number, clock: number, secs: number): number {
    const move = kitOf("ebi");
    const swim = Math.min(1, this.motion.speed / 8);
    let curl = 0.1 + this.flesh.done * 0.5;
    let side = Math.sin(clock * 11) * 0.12 * swim;
    let pitch = 0;
    let lift = 0;
    let rolling = false;
    if (hero.act === "attack") {
      const beat = move.attack[hero.step % move.attack.length]!;
      const wind = clamp(since / beat.windup, 0, 1);
      const out = clamp((since - beat.windup) / 0.12, 0, 1);
      const back = clamp((since - beat.windup - 0.12) / beat.recover, 0, 1);
      if (hero.step % 3 === 2) {
        curl += wind * 1.1 * (1 - out) - out * (1 - back) * 1.5;
        pitch = -wind * 0.3 * (1 - out) + out * (1 - back) * 0.5;
        lift = out * (1 - back) * 0.6;
      } else {
        const way = hero.step % 3 === 0 ? 1 : -1;
        side += way * (wind * 0.85 * (1 - out) - out * (1 - back) * 1.25);
      }
    } else if (hero.act === "a") {
      const wind = clamp(since / move.a.windup, 0, 1);
      const out = clamp((since - move.a.windup) / 0.25, 0, 1);
      curl += wind * 1.4 - out * 2.2;
      pitch = out * (1 - out) * 1.6;
    } else if (hero.act === "b") {
      const leap = clamp((since - move.b.windup) / 0.42, 0, 1);
      curl += Math.sin(leap * Math.PI) * 0.7;
      pitch = Math.cos(leap * Math.PI) * 0.7 * (leap > 0 && leap < 1 ? 1 : 0);
      lift = Math.sin(leap * Math.PI) * 3.4;
    } else if (hero.act === "ult") {
      const wind = clamp(since / move.ult.windup, 0, 1);
      curl = mix(curl, 1.28, wind);
      rolling = wind >= 1;
      lift = wind * 0.55;
    }
    this.#curl = chase(this.#curl, curl, 26, secs);
    this.#sway = chase(this.#sway, side, 26, secs);
    this.flesh.bend.set(this.#curl, this.#sway);
    if (rolling) this.#roll -= secs * 13;
    else this.#roll = chase(this.#roll, Math.round(this.#roll / TAU) * TAU, 10, secs);
    const bend = Math.max(0.02, Math.abs(this.#curl));
    const arch = ((1 - Math.cos(Math.min(Math.PI, bend * HALF))) / bend) * Math.sign(this.#curl);
    this.#lean.position.y = Math.max(0, arch * 0.82);
    this.#lean.rotation.z = pitch + this.#roll;
    return lift;
  }
}

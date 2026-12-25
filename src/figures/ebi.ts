import { Group } from "three/webgpu";
import { clamp, mix, TAU } from "#/math.ts";
import { mixPaint, paintOf } from "#/gloss/index.ts";
import type { Paint } from "#/gloss/index.ts";
import { ball, joined, placed, skin, tube } from "#/mold/index.ts";
import type { Cast, Coat, Point } from "#/mold/index.ts";
import type { Side } from "#/rules/index.ts";
import { Figure } from "./figure.ts";
import type { Limb, Moment, Moves, Posed } from "./figure.ts";
import { headband } from "./headband.ts";

type Joint = "curl" | "bow" | "pitch";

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
  const coat = (_: number, v = 0): Coat => ({
    raw: paintOf(0xaebcb0),
    done: paintOf(0xf58a55),
    shine: 0.9,
    loose: v * 0.7,
  });
  const parts: Cast[] = [];
  for (let at = 0; at < 5; at++)
    for (const side of [-1, 1]) {
      const y = -1.75 + at * PLATE;
      parts.push(
        placed(
          petal(0.5, 0.13, (v) => coat(0, v)),
          {
            at: [girth(y) * 0.9, y, side * 0.2],
            turn: [side * -0.3, 0, 1.9],
          },
        ),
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
  const coat = (_: number, v: number): Coat => ({
    raw: paintOf(0x8a5b44),
    done: paintOf(0xe2380f),
    shine: 1,
    loose: v * 0.8,
  });
  const firm = (): Coat => ({ raw: paintOf(0x8a5b44), done: paintOf(0xe2380f), shine: 1 });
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
        firm,
        6,
        3,
      ),
    );
  }
  parts.push(
    tube(
      (v) => [-0.5 + v * 0.06, 1.4 + v * 1.35, 0],
      (v) => 0.12 * (1 - v) + 0.015,
      firm,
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
    headband({ at: 1.24, radius: () => 0.72, out: 0.42, fall: 1.15, high: 0.5 }),
  ]);
}

export class Ebi extends Figure<Joint> {
  protected override readonly moves: Moves<Joint> = {
    attack: [
      { wind: { bow: 0.95, yaw: -0.3 }, hit: { bow: -1.25, yaw: 0.7, ahead: 0.5 } },
      { wind: { bow: -0.95, yaw: 0.3 }, hit: { bow: 1.25, yaw: -0.7, ahead: 0.5 } },
      {
        wind: { curl: 1.15, pitch: -0.3, lift: 0.3 },
        hit: { curl: -0.5, pitch: 0.62, lift: 0.8, ahead: 0.7 },
      },
    ],
    a: [
      {
        wind: { curl: 1.35, squash: 0.12 },
        hit: { curl: -0.95, pitch: 0.55, lift: 0.7 },
      },
    ],
    b: [
      {
        wind: { curl: 0.9, squash: 0.2, pitch: 0.2 },
        hit: (secs) => {
          const leap = clamp(secs / 0.42, 0, 1);
          return { curl: Math.sin(leap * Math.PI) * 0.8, pitch: mix(0.75, -0.95, leap) };
        },
      },
    ],
    ult: [{ wind: { curl: 1.1, lift: 0.5, squash: 0.1 }, hit: { curl: 1.1, lift: 0.35 } }],
  };
  readonly #lean = new Group();
  readonly #prawn: Limb;

  constructor(side: Side) {
    super(side, "ebi", 1.06);
    this.#prawn = this.part("prawn", ebiCast, this.#lean);
    this.#prawn.mesh.rotation.z = -Math.PI / 2;
    this.body.add(this.#lean);
  }

  protected override rest({ hero, speed, stride, clock, cooked }: Moment): Posed<Joint> {
    const swim = clamp(speed / 7, 0, 1);
    return {
      curl: 0.1 + cooked * 0.44 + Math.sin(clock * 2.3 + hero.id) * 0.05,
      bow: Math.sin((stride / 1.7) * Math.PI) * 0.24 * swim,
      yaw: Math.cos((stride / 1.7) * Math.PI) * 0.1 * swim,
      lift: 0.42,
    };
  }

  protected override shape({ beat }: Moment): void {
    const curl = this.joint("curl");
    const { flesh } = this.#prawn;
    flesh.lean(curl, this.joint("bow"));
    flesh.flow.set(-flesh.flow.y, flesh.flow.x, flesh.flow.z, 0);
    const bend = Math.max(0.02, Math.abs(curl));
    const arch = ((1 - Math.cos(Math.min(Math.PI, bend * HALF))) / bend) * Math.sign(curl);
    const rolling = beat.slot === "ult" && beat.phase === "hit";
    this.#lean.position.y = Math.max(0, arch * 0.82);
    this.#lean.rotation.z = rolling ? -beat.secs * 13 : this.joint("pitch");
  }
}

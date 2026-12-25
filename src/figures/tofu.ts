import { Group } from "three/webgpu";
import { clamp, mix, TAU } from "#/math.ts";
import { mixPaint, paintOf } from "#/gloss/index.ts";
import { ball, block, joined, kneaded, lathe, mottle, placed, sheet } from "#/mold/index.ts";
import type { Cast, Coat, Point } from "#/mold/index.ts";
import type { Side } from "#/rules/index.ts";
import { Figure } from "./figure.ts";
import type { Moment, Moves, Posed } from "./figure.ts";
import { headband, squared } from "./headband.ts";

type Joint = "crumble" | "slide";

const HALF: Point = [1.22, 1.2, 1.22];
const CENTER = 1.12;
const RAW = paintOf(0xfdfaf2);
const DONE = paintOf(0xf3dfb4);
const STAIN = paintOf(0xc98a45);
const SOY = paintOf(0x2b0e05);

function poured(x: number, z: number): number {
  const angle = Math.atan2(z, x);
  return 0.86 + Math.sin(angle * 3 + 1) * 0.1 + Math.sin(angle * 5) * 0.05 - Math.hypot(x, z);
}

function dripping(at: Point): number {
  const [x, y, z] = at;
  if (y > HALF[1] - 0.1) return Math.max(poured(x, z), 0.3 - Math.abs(z - 0.42) + (x > 0 ? 0 : -9));
  const drip = (from: number, wide: number, low: number) =>
    Math.min(wide - Math.abs(from) * (1 + (HALF[1] - y) * 0.16), y - low);
  if (x > HALF[0] - 0.12) return Math.max(drip(z - 0.42, 0.27, -0.35), drip(z + 0.25, 0.17, 0.5));
  if (z > HALF[2] - 0.12) return drip(x + 0.2, 0.2, 0.15);
  return -1;
}

function curd(at: Point): Coat {
  const wet = clamp(dripping(at) * 14, 0, 1);
  const low = clamp((0.35 - at[1]) * 0.8 + mottle(at[0] * 2, at[1] * 2, at[2] * 2) * 0.4, 0, 1);
  return {
    raw: mixPaint(RAW, SOY, wet),
    done: mixPaint(mixPaint(DONE, STAIN, low * 0.75), SOY, wet),
    shine: mix(0.72, 2.1, wet),
  };
}

function weave(value: number): number {
  return Math.abs(Math.cos((value * Math.PI) / 0.4)) ** 10;
}

function slab(): Cast {
  return kneaded(block(HALF, 0.17, curd, 34), (at, normal) => {
    const [x, y, z] = at;
    const wet = clamp(dripping(at) * 9, 0, 1);
    const flat = Math.max(...normal.map(Math.abs)) > 0.97 ? 1 : 0;
    const [s, t] = Math.abs(normal[1]) > 0.7 ? [x, z] : Math.abs(normal[0]) > 0.7 ? [y, z] : [x, y];
    const lump = (mottle(x * 1.7 + 4, y * 1.7, z * 1.7) - 0.5) * 0.09;
    const push = lump - Math.max(weave(s), weave(t)) * 0.035 * flat * (1 - wet) + wet * 0.05;
    return [x + normal[0] * push, y + CENTER + normal[1] * push, z + normal[2] * push];
  });
}

function relish(): Cast {
  const top = CENTER + HALF[1];
  const ginger = placed(
    kneaded(
      ball(0.46, () => ({ raw: paintOf(0xf3dc8a), done: paintOf(0xe9c766), shine: 0.9 }), 18),
      ([x, y, z], [nx, ny, nz]) => {
        const lump = mottle(x * 7, y * 7, z * 7) * 0.13;
        return [x + nx * lump, y * 0.78 + ny * lump, z + nz * lump];
      },
    ),
    { at: [-0.12, top + 0.22, -0.1] },
  );
  const rings = Array.from({ length: 9 }, (_, at) => {
    const turn = at * 2.4;
    const far = 0.34 + (at % 3) * 0.17;
    const paint = at % 2 ? paintOf(0x5aa33c) : paintOf(0xb8d873);
    return placed(
      lathe(
        [
          [0.07, 0],
          [0.07, 0.09],
          [0.15, 0.1],
          [0.16, 0],
          [0.07, -0.01],
        ],
        () => ({ raw: paint, done: paint, shine: 1.1 }),
        10,
        1,
      ),
      {
        at: [Math.cos(turn) * far, top + 0.06 + (at % 2) * 0.06, Math.sin(turn) * far],
        turn: [Math.sin(at * 5) * 0.5, at, Math.cos(at * 3) * 0.5],
      },
    );
  });
  const shavings = Array.from({ length: 7 }, (_, at) => {
    const turn = at * 0.95 + 0.3;
    const long = 0.8 + (at % 3) * 0.2;
    const coat = (_u: number, v: number): Coat => {
      const paint = mixPaint(paintOf(0xb5673c), paintOf(0xe9b98c), v);
      return { raw: paint, done: paint, shine: 0.9, loose: v };
    };
    return placed(
      sheet(
        0.03,
        (u, v) => [
          v * long * 0.75,
          0.16 + Math.sin(v * 2.6) * long * 0.62,
          (u - 0.5) * 0.36 * (1 - v * 0.4) + Math.sin(v * 5 + at) * 0.08,
        ],
        coat,
        4,
        10,
      ),
      { at: [Math.cos(turn) * 0.16, top + 0.2, Math.sin(turn) * 0.16], turn: [0, -turn, 0] },
    );
  });
  return joined([ginger, ...rings, ...shavings]);
}

function crumb(seed: number): Cast {
  const size: Point = [
    0.5 + mottle(seed, 1) * 0.3,
    0.42 + mottle(seed, 5) * 0.28,
    0.5 + mottle(seed, 9) * 0.3,
  ];
  return kneaded(block(size, 0.12, curd, 9), ([x, y, z], [nx, ny, nz]) => {
    const lump = (mottle(x * 3 + seed * 7, y * 3, z * 3) - 0.5) * 0.34;
    return [x + nx * lump, y + ny * lump, z + nz * lump];
  });
}

const CRUMBS = [0, 1, 2, 3, 4, 5, 6] as const;

export class Tofu extends Figure<Joint> {
  protected override readonly moves: Moves<Joint> = {
    attack: [
      { wind: { yaw: 0.75, lean: -0.12, squash: 0.1 }, hit: { yaw: -0.7, lean: 0.3, ahead: 0.8 } },
      { wind: { yaw: -0.8, lean: -0.1, squash: 0.1 }, hit: { yaw: 0.7, lean: 0.3, ahead: 0.8 } },
      {
        wind: { lean: -0.42, lift: 0.7, ahead: -0.4, squash: -0.12 },
        hit: { lean: 0.62, ahead: 1.05, squash: 0.2 },
      },
    ],
    a: [{ wind: { squash: 0.3 }, hit: { squash: -0.26, lift: 0.5 } }],
    b: [
      { wind: { lean: -0.3, ahead: -0.7, yaw: 0.78 }, hit: { lean: 0.5, yaw: 0.78, ahead: 0.3 } },
    ],
    ult: [
      {
        wind: { squash: 0.34, lift: 0.2 },
        hit: { squash: 0.1 },
      },
    ],
  };
  readonly #whole = new Group();
  readonly #crumbs: Group[];

  constructor(side: Side) {
    super(side, "tofu", 1.04);
    this.part("slab", slab, this.#whole);
    this.part("relish", relish, this.#whole);
    this.part(
      "band",
      () =>
        headband({ at: CENTER + 0.42, radius: squared(HALF[0] + 0.02, 9), around: 56, high: 0.44 }),
      this.#whole,
    );
    this.body.add(this.#whole);
    this.#crumbs = CRUMBS.map((at) => {
      const group = new Group();
      this.part(`crumb${at}`, () => crumb(at), group);
      if (at === 0)
        this.part(
          "loop",
          () => placed(headband({ at: 0, radius: () => 0.72 }), { turn: [0.2, 0, 0.3] }),
          group,
        );
      this.body.add(group);
      return group;
    });
  }

  protected override rest({ stride, speed, aura }: Moment): Posed<Joint> {
    const share = clamp(speed / 6, 0, 1);
    const step = (stride / 1.7) * Math.PI;
    return {
      yaw: Math.sin(step) * 0.32 * share,
      roll: Math.cos(step) * 0.14 * share,
      lift: Math.abs(Math.cos(step)) * 0.22 * share,
      lean: 0.06 * share,
      crumble: aura === "kuzushi" ? 1 : 0,
    };
  }

  protected override shape({ clock, hero }: Moment): void {
    const crumble = clamp(this.joint("crumble"), 0, 1.1);
    const broken = crumble > 0.5;
    this.#whole.visible = !broken;
    this.#crumbs.forEach((crumbled, at) => {
      crumbled.visible = broken;
      const turn = (at / CRUMBS.length) * TAU + clock * 2.4;
      const far = at === 0 ? 0 : 1.75 * crumble;
      crumbled.position.set(
        Math.cos(turn) * far,
        at === 0 ? 1.05 : 0.7 + Math.sin(clock * 5 + at * 2) * 0.4,
        Math.sin(turn) * far,
      );
      crumbled.rotation.set(clock * 1.9 + at, turn + hero.id, at * 1.3 + clock);
      crumbled.scale.setScalar(at === 0 ? 1.35 : 1);
    });
  }
}

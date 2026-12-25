import { clamp, mix, TAU } from "#/math.ts";
import { mixPaint, paintOf } from "#/gloss/index.ts";
import { ball, block, joined, kneaded, mottle, skin } from "#/mold/index.ts";
import type { Cast, Coat, Point } from "#/mold/index.ts";
import type { Side } from "#/rules/index.ts";
import { Figure } from "./figure.ts";
import type { Limb, Moment, Moves, Posed } from "./figure.ts";
import { headband, squared } from "./headband.ts";

type Joint = "puff" | "tip";

const HALF: Point = [1.3, 0.82, 1.3];
const CENTER = 0.72;
const WHITE = paintOf(0xfdf9ee);
const CREAM = paintOf(0xfbeed2);
const TOAST = paintOf(0xc27a2c);
const SCORCH = paintOf(0x5e2c10);

function toasted(at: Point, amount: number): Coat {
  const cloud = mottle(at[0] * 1.6 + 3, at[1] * 1.6, at[2] * 1.6);
  const brown = clamp((amount + cloud - 0.72) * 2.4, 0, 1);
  return {
    raw: mixPaint(WHITE, paintOf(0xefe4cb), clamp(cloud * 0.7 - 0.2, 0, 1)),
    done: mixPaint(mixPaint(CREAM, TOAST, brown), SCORCH, clamp((brown - 0.72) * 2.6, 0, 1)),
    shine: mix(1.05, 0.7, brown),
  };
}

function grilled(at: Point): Coat {
  const [x, y, z] = at;
  if (y < 0.4) return toasted(at, 0.12);
  const bar = (value: number) => clamp(1 - Math.abs(Math.abs(value) - 0.44) * 8, 0, 1);
  const mark = Math.max(bar(x), bar(z)) * clamp(1.25 - Math.max(Math.abs(x), Math.abs(z)), 0, 1);
  const base = toasted(at, 0.36);
  return { ...base, done: mixPaint(base.done, SCORCH, clamp(mark * 2.4, 0, 0.92)) };
}

function cake(): Cast {
  const body = kneaded(block(HALF, 0.42, grilled, 20), ([x, y, z], [nx, ny, nz]) => {
    const belly = 1 + 0.13 * (1 - (y / HALF[1]) ** 2);
    const lump = (mottle(x * 1.4, y * 1.4 + 5, z * 1.4) - 0.5) * 0.14;
    return [x * belly + nx * lump, y + CENTER + ny * lump, z * belly + nz * lump];
  });
  const wrap = skin({
    across: 60,
    along: 8,
    loop: true,
    shape: (u, v) => {
      const angle = -u * TAU;
      const y = mix(-0.62, 0.3, v);
      const r =
        squared(HALF[0] * (1.13 - (y / HALF[1]) ** 2 * 0.13), 4.6)(angle) +
        0.1 +
        mottle(Math.cos(angle) * 9, v * 3, Math.sin(angle) * 9) * 0.05;
      return [Math.cos(angle) * r, y + CENTER - 0.14, Math.sin(angle) * r];
    },
    coat: (u, v) => {
      const paint = mixPaint(
        paintOf(0x10140e),
        paintOf(0x2c3a22),
        mottle(Math.cos(u * TAU) * 14, v * 5, Math.sin(u * TAU) * 14) ** 2,
      );
      return { raw: paint, done: paint, shine: 1.05 };
    },
  });
  return joined([body, wrap]);
}

function blister(): Cast {
  return kneaded(
    ball(1, (_, __, at) => toasted(at, clamp(at[1] * 0.75 + 0.02, 0, 0.8)), 30),
    ([x, y, z], [nx, ny, nz]) => {
      const seam = Math.sin(Math.atan2(z, x) * 5 + y * 2) * 0.035 * (1 - y * y);
      const lump = (mottle(x * 1.8 + 9, y * 1.8, z * 1.8) - 0.5) * 0.12 + seam;
      return [x + nx * lump, y * 0.94 + 0.62 + ny * lump, z + nz * lump];
    },
  );
}

export class Mochi extends Figure<Joint> {
  protected override readonly moves: Moves<Joint> = {
    attack: [
      {
        wind: { squash: 0.3, ahead: -0.5, lean: -0.2 },
        hit: { squash: -0.3, ahead: 1, lean: 0.62, lift: 0.3 },
      },
      { wind: { lift: 1.3, squash: -0.3 }, hit: { squash: 0.46, lift: 0 } },
    ],
    a: [
      {
        wind: { squash: 0.32, ahead: -0.6, lean: -0.3 },
        hit: { squash: -0.2, ahead: 0.7, lean: 0.75, tip: 0.3 },
      },
    ],
    b: [{ wind: { lift: 1.9, squash: -0.36 }, hit: { squash: 0.62 } }],
    ult: [
      {
        wind: { squash: 0.3, puff: 0.5 },
        hit: (secs, share) => ({
          puff: mix(1.2, 3.6, share) + Math.sin(secs * 26) * 0.12 * share,
          squash: 0.18,
        }),
      },
    ],
  };
  readonly #blister: Limb;

  constructor(side: Side) {
    super(side, "mochi", 1.04);
    this.part("cake", cake);
    this.#blister = this.part("blister", blister);
    this.part("band", () =>
      headband({
        at: CENTER - 0.22,
        radius: squared(HALF[0] * 1.17, 4.6),
        around: 60,
        high: 0.4,
      }),
    );
  }

  protected override rest({ stride, speed, clock, cooked, hero }: Moment): Posed<Joint> {
    const share = clamp(speed / 5, 0, 1);
    const hop = Math.abs(Math.sin((stride / 2.6) * Math.PI));
    return {
      lift: hop * 0.75 * share,
      squash: (0.24 - hop * 0.46) * share,
      lean: share * 0.1,
      puff: mix(0.34, 0.92, cooked) + Math.sin(clock * 3.4 + hero.id) * 0.05 * (1 + cooked),
      tip: Math.sin(clock * 2.3 + hero.id) * 0.06,
    };
  }

  protected override shape(): void {
    const puff = Math.max(0.05, this.joint("puff"));
    const { mesh } = this.#blister;
    mesh.position.set(
      this.joint("tip") * 0.4,
      CENTER + HALF[1] * 0.72 - 0.34 * Math.min(1, puff),
      0,
    );
    mesh.scale.set(puff, puff * 1.04, puff);
    mesh.rotation.z = -this.joint("tip");
  }
}

import { Group } from "three/webgpu";
import { clamp, mix, TAU } from "#/math.ts";
import { mixPaint, paintOf } from "#/gloss/index.ts";
import { ball, joined, kneaded, mottle, placed, skin, tube } from "#/mold/index.ts";
import type { Cast, Coat } from "#/mold/index.ts";
import type { Side } from "#/rules/index.ts";
import { Figure } from "./figure.ts";
import type { Moment, Moves, Posed } from "./figure.ts";
import { bow, girdle } from "./headband.ts";

type Joint = "jaw" | "tongue";

const HINGE = -1.12;
const DOME = 0.98;
const BASE = paintOf(0xe6cd9c);
const PALE = paintOf(0xf8ecd2);
const RAY = paintOf(0x9a5f34);
const DARK = paintOf(0x4d2a18);
const PEARL = paintOf(0xfdf6ea);
const GOLD = paintOf(0xd9a63a);
const INDIGO = paintOf(0x7c3b2a);

function margin(turn: number): [number, number] {
  const front = Math.cos(turn);
  return [0.12 + front * 1.42 + (1 - Math.abs(Math.sin(turn))) * 0.06, Math.sin(turn) * 1.62];
}

function valve(u: number, r: number, thick: number): [number, number, number] {
  const turn = -u * TAU;
  const [x, z] = margin(turn);
  const peak = Math.max(0, 1 - r ** 2.3) ** 0.62;
  const ridge = Math.sin(r * 52) * 0.012 * r;
  return [
    mix(HINGE + 0.28, x, r) * (1 - thick * 0.06),
    peak * DOME * (1 - thick * 0.14) + ridge * (1 - thick) + 0.03,
    z * r * (1 - thick * 0.05),
  ];
}

function painted(u: number, r: number): Coat {
  const turn = u * TAU;
  const wave = mottle(u * 26, r * 6, 3);
  const ring = Math.sin(r * 30 + wave * 2) > 0.62 ? 0.5 : 0;
  const tent = Math.abs(((u * 22 + Math.abs(((r * 9) % 2) - 1) * 0.9) % 1) - 0.5) < 0.13 ? 1 : 0;
  const beam =
    clamp((0.34 - Math.abs(Math.abs(turn - Math.PI) - 2.5)) * 5, 0, 1) * clamp(r * 1.6, 0, 1);
  const tone = clamp(beam * 0.8 + tent * 0.62 * clamp((r - 0.24) * 3, 0, 1) + ring * 0.5, 0, 1);
  const crown = clamp((0.28 - r) * 5, 0, 1);
  return {
    raw: mixPaint(mixPaint(BASE, RAY, tone), DARK, crown * 0.6 + tone * 0.24),
    done: mixPaint(mixPaint(PALE, paintOf(0xb8652f), tone), paintOf(0x7a3a1c), crown * 0.6),
    shine: 1.6,
  };
}

function motif(u: number, r: number): Coat {
  const [x, z] = margin(-u * TAU);
  const [px, pz] = [x * r, z * r];
  const cloud = Math.sin(px * 5 + Math.sin(pz * 3) * 1.4) > 0.55;
  const petals = 0.4 + Math.cos(Math.atan2(pz, px - 0.3) * 5) * 0.12;
  const bloom = Math.hypot(px - 0.3, pz);
  const paint =
    r > 0.9
      ? GOLD
      : bloom < 0.13
        ? GOLD
        : bloom < petals
          ? paintOf(0xd8402a)
          : cloud
            ? GOLD
            : r > 0.84
              ? INDIGO
              : PEARL;
  return { raw: paint, done: paint, shine: 1.5 };
}

function half(): Cast {
  const outer = skin({
    across: 56,
    along: 22,
    loop: true,
    shape: (u, v) => valve(u, 1 - v, 0),
    coat: (u, v) => painted(u, 1 - v),
  });
  const inner = skin({
    across: 56,
    along: 14,
    loop: true,
    shape: (u, v) => valve(u, v, 1),
    coat: motif,
  });
  return joined([outer, inner]);
}

function meat(): Cast {
  const coat = (hex: number, done: number): Coat => ({
    raw: paintOf(hex),
    done: paintOf(done),
    shine: 1.7,
  });
  const belly = placed(
    kneaded(
      ball(1, () => coat(0xf6cfa8, 0xf1b458), 24),
      ([x, y, z], [nx, ny, nz]) => {
        const lump = (mottle(x * 2.4, y * 2.4, z * 2.4) - 0.5) * 0.3;
        return [x + nx * lump, y + ny * lump, z + nz * lump];
      },
    ),
    { at: [0.1, 0.16, 0], size: [1.05, 0.42, 1.18] },
  );
  const mantle = tube(
    (v) => {
      const turn = (v - 0.5) * 4.4;
      const [x, z] = margin(turn);
      return [x * 0.84, 0.1 + Math.sin(turn * 9) * 0.1, z * 0.84];
    },
    () => 0.15,
    () => coat(0xfbe6cc, 0xe08a3c),
    8,
    60,
  );
  const foot = placed(
    ball(0.46, () => coat(0xffe9d2, 0xf7d398), 16),
    { at: [0.72, 0.36, 0], size: [1.35, 0.55, 0.62], turn: [0, 0, 0.3] },
  );
  return joined([belly, mantle, foot]);
}

export class Hamaguri extends Figure<Joint> {
  protected override readonly moves: Moves<Joint> = {
    attack: [
      {
        wind: { jaw: 0.55, lean: -0.26 },
        hit: { jaw: -0.5, lean: 0.22, ahead: -0.3, squash: 0.1 },
      },
    ],
    a: [{ wind: { squash: 0.24, jaw: -0.3 }, hit: { jaw: 0.75, squash: -0.2, lift: 0.3 } }],
    b: [{ wind: { jaw: 0.5, lift: 0.5 }, hit: { jaw: -0.8, squash: 0.24 } }],
    ult: [
      {
        wind: { squash: 0.34, jaw: -0.5 },
        hit: { jaw: 0.5, squash: -0.14, lift: 0.3, tongue: 0.6 },
      },
    ],
  };
  readonly #upper = new Group();
  readonly #lower = new Group();
  readonly #meat = new Group();

  constructor(side: Side) {
    super(side, "hamaguri", 1.02);
    const top = new Group();
    top.position.x = -HINGE;
    this.#upper.position.set(HINGE, 0.72, 0);
    this.#lower.position.set(HINGE, 0.66, 0);
    this.part("half", half, top);
    this.part(
      "band",
      () =>
        joined([
          girdle((angle, v) => {
            const [x, y, z] = valve(-angle / TAU, 0.8 - v * 0.24, 0);
            const puff = Math.sin(v * Math.PI) ** 0.5 * 0.08 + 0.01;
            return [x * (1 + puff * 0.6), y + puff, z * (1 + puff * 0.6)];
          }),
          bow([-0.98, 0.72, 0], Math.PI, { out: 0.8, fall: 0.7, long: 1.3 }),
        ]),
      top,
    );
    this.#upper.add(top);
    const under = new Group();
    under.position.x = -HINGE;
    this.part("under", () => placed(half(), { size: [1, -0.86, 1] }), under);
    this.#lower.add(under);
    this.#meat.position.set(0, 0.62, 0);
    this.part("meat", meat, this.#meat);
    this.body.add(this.#upper, this.#lower, this.#meat);
  }

  protected override rest({ stride, speed, clock, cooked, hero, aura }: Moment): Posed<Joint> {
    const share = clamp(speed / 5, 0, 1);
    const clap = Math.sin((stride / 1.9) * Math.PI) ** 2;
    const breath = Math.sin(clock * 2 + hero.id) * 0.05;
    return {
      jaw: (aura === "tsuyu" ? 1.3 : mix(0.14, 0.72, cooked)) + breath + share * (clap * 0.4 - 0.1),
      lift: share * (1 - clap) * 0.5,
      lean: -0.1 + share * 0.12,
      tongue: cooked * 0.5,
    };
  }

  protected override shape(): void {
    const jaw = clamp(this.joint("jaw"), 0, 1.7);
    this.#upper.rotation.z = jaw * 0.74;
    this.#lower.rotation.z = -jaw * 0.16;
    this.#meat.scale.setScalar(0.82 + this.joint("tongue") * 0.18);
  }
}

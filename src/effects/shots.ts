import { Group, Vector3 } from "three/webgpu";
import { TAU } from "#/math.ts";
import { Flock, SOUPS, Stance } from "#/flock/index.ts";
import { mixPaint, paintOf } from "#/gloss/index.ts";
import { ball, joined, placed, skin } from "#/mold/index.ts";
import type { Cast, Coat, Point } from "#/mold/index.ts";
import type { ShotState } from "#/rules/index.ts";

const RESIN: Coat = { raw: [1, 1, 1], done: [1, 1, 1], shine: -1.5 };
const solid = (hex: number, shine: number): Coat => {
  const paint = paintOf(hex);
  return { raw: paint, done: paint, shine };
};

function blob(): Cast {
  return joined([
    ball(0.52, () => RESIN, 18),
    placed(
      ball(0.34, () => RESIN, 12),
      { at: [-0.62, 0.12, 0] },
    ),
    placed(
      ball(0.2, () => RESIN, 10),
      { at: [-1.08, 0.22, 0] },
    ),
  ]);
}

function ring(): Cast {
  const band = (inner: number, outer: number, hex: number) =>
    skin({
      across: 30,
      along: 12,
      loop: true,
      shape: (u, v) => {
        const a = -u * TAU;
        const b = v * TAU;
        const middle = (inner + outer) / 2;
        const half = (outer - inner) / 2;
        const soft = (value: number) => Math.sign(value) * Math.abs(value) ** 0.5;
        const r = middle + soft(Math.cos(b)) * half;
        return [Math.cos(a) * r, soft(Math.sin(b)) * 0.17, Math.sin(a) * r];
      },
      coat: () => solid(hex, 1),
    });
  return joined([band(0.62, 0.8, 0x3d8b3a), band(0.42, 0.58, 0x86b94c), band(0.2, 0.36, 0xd9e6a0)]);
}

function core(): Cast {
  return skin({
    across: 20,
    along: 26,
    loop: true,
    shape: (u, v) => {
      const a = u * TAU;
      const end = Math.min(1, Math.min(v, 1 - v) * 9) ** 0.5;
      const r = 0.56 * end;
      return [1.5 - v * 3.4, Math.cos(a) * r, Math.sin(a) * r];
    },
    coat: (u, v) => {
      const line = Math.sin(u * TAU * 8) > 0.8 ? 0.3 : 0;
      const paint = mixPaint(paintOf(0xfdfbe6), paintOf(0x9ccb52), Math.min(1, v * 1.1 + line));
      return { raw: paint, done: paint, shine: 1.3 };
    },
  });
}

const pellet = (size: Point, hex: number) =>
  placed(
    ball(1, () => solid(hex, 1.1), 14),
    { size },
  );

const AHEAD = new Vector3(1, 0, 0);

export class Shots {
  readonly root = new Group();
  readonly #flocks = {
    boil: new Flock(blob(), 24, SOUPS),
    yolk: new Flock(
      joined([
        ball(0.36, () => solid(0xf09018, 1.4), 14),
        placed(
          ball(0.2, () => solid(0xf5a82a, 1.4), 10),
          { at: [-0.42, 0.05, 0] },
        ),
      ]),
      40,
    ),
    wagiri: new Flock(ring(), 24),
    teppo: new Flock(core(), 8),
    hira: new Flock(pellet([0.95, 0.14, 0.7], 0xc4483c), 8),
    nobi: new Flock(pellet([0.95, 0.62, 0.62], 0xfbf6ea), 8),
    suna: new Flock(pellet([0.42, 0.34, 0.34], 0xc9a86a), 24),
    houshi: new Flock(pellet([0.42, 0.42, 0.42], 0xe6d3a4), 24),
  };
  readonly #puffs = new Flock(
    ball(0.3, () => solid(0xfffdf6, 0.5), 10),
    64,
  );
  readonly #stance = new Stance();

  constructor() {
    this.root.add(...Object.values(this.#flocks).map((flock) => flock.mesh), this.#puffs.mesh);
  }

  draw(shots: readonly ShotState[], clock: number): void {
    for (const flock of Object.values(this.#flocks)) flock.begin();
    this.#puffs.begin();
    for (const shot of shots) {
      const high = shot.shot === "boil" ? 1.9 : 1.15;
      this.#stance.at(shot.x, high, shot.z).turn(-shot.face);
      if (shot.shot === "wagiri") this.#stance.turn(0.5, AHEAD).turn(clock * 26);
      this.#flocks[shot.shot].add(this.#stance.matrix, shot.side);
      if (shot.shot !== "teppo") continue;
      const held = Math.floor(clock * 24);
      for (let at = 0; at < 7; at++) {
        const back = 2.2 + at * 0.85;
        const off = Math.sin(at * 7.3 + held) * 0.35;
        this.#stance.at(
          shot.x - Math.cos(shot.face) * back - Math.sin(shot.face) * off,
          high + at * 0.1 + Math.cos(at * 5.1 + held) * 0.2,
          shot.z - Math.sin(shot.face) * back + Math.cos(shot.face) * off,
        );
        this.#puffs.add(this.#stance.size(1.35 - at * 0.15).matrix, shot.side);
      }
    }
    for (const flock of Object.values(this.#flocks)) flock.end();
    this.#puffs.end();
  }
}

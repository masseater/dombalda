import { Group } from "three/webgpu";
import { Flock, SOUPS, Stance } from "#/flock/index.ts";
import { joined, placed, ball, skin } from "#/mold/index.ts";
import type { Cast, Coat } from "#/mold/index.ts";
import type { Side } from "#/rules/index.ts";

const RESIN: Coat = { raw: [1, 1, 1], done: [1, 1, 1], shine: -1.5 };
const RATE = 16;

function arc(from: number, to: number, thick: number): Cast {
  const blade = skin({
    across: 10,
    along: 30,
    loop: true,
    shape: (u, v) => {
      const a = from + (to - from) * v;
      const b = u * Math.PI * 2;
      const bulk = Math.sin(Math.min(1, 0.04 + v * 0.96) * Math.PI) ** 0.7 * thick;
      const r = 0.86 + Math.cos(b) * bulk * 0.62;
      return [Math.cos(a) * r, 0.3 + Math.sin(b) * bulk * 0.34 + bulk * 0.3, Math.sin(a) * r];
    },
    coat: () => RESIN,
  });
  const beads = [0, 1, 2].map((at) =>
    placed(
      ball(0.03 + thick * 0.09, () => RESIN, 8),
      {
        at: [
          Math.cos(to + 0.1 + at * 0.09) * (0.86 + at * 0.05),
          0.3 + at * 0.07,
          Math.sin(to + 0.1 + at * 0.09) * (0.86 + at * 0.05),
        ],
      },
    ),
  );
  return joined([blade, ...beads]);
}

interface Sweep {
  x: number;
  z: number;
  face: number;
  size: number;
  way: 1 | -1;
  side: Side;
  born: number;
}

export class Sweeps {
  readonly root = new Group();
  readonly #poses = [arc(-1, 0.2, 0.17), arc(-0.8, 0.9, 0.21), arc(0.1, 1, 0.1)].map(
    (cast) => new Flock(cast, 12, SOUPS),
  );
  #sweeps: Sweep[] = [];
  readonly #stance = new Stance();

  constructor() {
    this.root.add(...this.#poses.map((flock) => flock.mesh));
  }

  swing(sweep: Sweep): void {
    this.#sweeps.push(sweep);
  }

  draw(clock: number): void {
    for (const flock of this.#poses) flock.begin();
    this.#sweeps = this.#sweeps.filter((each) => clock - each.born < this.#poses.length / RATE);
    for (const sweep of this.#sweeps) {
      const step = Math.max(0, Math.floor((clock - sweep.born) * RATE));
      this.#stance.at(sweep.x, 0, sweep.z).turn(-sweep.face);
      this.#stance.size(sweep.size, sweep.size * 0.8, sweep.size * sweep.way);
      this.#poses[step]!.add(this.#stance.matrix, sweep.side);
    }
    for (const flock of this.#poses) flock.end();
  }
}

import { Group, Vector3 } from "three/webgpu";
import { clamp, TAU } from "#/math.ts";
import { Flock, Stance } from "#/flock/index.ts";
import { mixPaint, paintOf } from "#/gloss/index.ts";
import { skin } from "#/mold/index.ts";
import type { Cast } from "#/mold/index.ts";
import { TICKS } from "#/rules/index.ts";
import type { ZoneState } from "#/rules/index.ts";

function peel(): Cast {
  return skin({
    across: 34,
    along: 16,
    shape: (u, v) => {
      const a = (u - 0.5) * TAU * 0.86;
      const open = v * v * 0.75;
      const r = 0.86 + open + Math.sin(a * 5) * 0.05 * v;
      return [Math.cos(a) * r, v * 3.5 - 0.9 - Math.max(0, v - 0.6) ** 2 * 3, Math.sin(a) * r];
    },
    coat: (u, v) => {
      const line = Math.sin(u * 90) > 0.72 ? 0.5 : 0;
      const paint = mixPaint(
        mixPaint(paintOf(0xf5f4e4), paintOf(0x8fbf55), clamp((v - 0.45) * 2.2, 0, 1)),
        paintOf(0xffffff),
        line,
      );
      return { raw: paint, done: paint, shine: 1.2 };
    },
  });
}

function strand(): Cast {
  return skin({
    across: 5,
    along: 16,
    loop: true,
    shape: (u, v) => {
      const a = u * TAU;
      const y = (v - 0.5) * 2.5;
      const sway = Math.sin(v * 5.2) * 0.32;
      const r = 0.07 * Math.sin(Math.min(1, 0.12 + v * 0.8) * Math.PI) ** 0.5;
      return [sway + Math.cos(a) * r, y, Math.sin(a) * r];
    },
    coat: (_, v) => {
      const paint = mixPaint(paintOf(0xfffff4), paintOf(0xd7e8a6), v * 0.6);
      return { raw: paint, done: paint, shine: 1.1 };
    },
  });
}

const STRANDS = 58;
const SIDEWAYS = new Vector3(0, 0, 1);

export class Leftovers {
  readonly root = new Group();
  readonly #peels = new Flock(peel(), 8);
  readonly #strands = new Flock(strand(), STRANDS * 4);
  readonly #stance = new Stance();

  constructor() {
    this.root.add(this.#peels.mesh, this.#strands.mesh);
  }

  draw(zones: readonly ZoneState[], tick: number): void {
    this.#peels.begin();
    this.#strands.begin();
    for (const zone of zones) {
      const age = (tick - zone.born) / TICKS;
      const left = zone.last / TICKS - age;
      if (zone.zone === "peel") {
        const rise = clamp(Math.min(age * 7, left * 5), 0.01, 1);
        this.#stance
          .at(zone.x, 0, zone.z)
          .turn(zone.id * 1.7)
          .size(1.15, rise * 1.05, 1.15);
        this.#peels.add(this.#stance.matrix, zone.side);
      }
      if (zone.zone === "shiraga") this.#rain(zone, age, left);
    }
    this.#peels.end();
    this.#strands.end();
  }

  #rain(zone: ZoneState, age: number, left: number): void {
    const held = Math.floor(age * 15) / 15;
    for (let at = 0; at < STRANDS; at++) {
      const loop = 0.72;
      const phase = (at * 0.618) % 1;
      const turnCount = Math.floor((held + 0.18) / loop - phase);
      const fall = (held + 0.18) / loop - phase - turnCount;
      if (turnCount < 0 || left < fall * loop * 0.3) continue;
      const seed = at * 12.9898 + turnCount * 78.233;
      const a = ((Math.sin(seed) * 43758.5453) % 1) * TAU;
      const r = Math.sqrt(Math.abs((Math.sin(seed * 1.7) * 24634.6345) % 1)) * zone.size * 0.94;
      const stuck = fall > 0.42;
      const y = stuck ? 0.55 - (fall - 0.42) * 2.6 : 15 * (1 - fall / 0.42) + 0.55;
      this.#stance.at(zone.x + Math.cos(a) * r, y, zone.z + Math.sin(a) * r).turn(a * 3);
      this.#stance.turn(Math.sin(seed * 3) * 0.35, SIDEWAYS);
      this.#strands.add(this.#stance.matrix, zone.side);
    }
  }
}

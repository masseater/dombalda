import type { Vector3 } from "three/webgpu";
import type { V } from "#/render/index.ts";
import type { Dice } from "./dice.ts";
import type { Glints } from "./glints.ts";
import type { Lamps } from "./lamps.ts";
import type { Masses } from "./masses.ts";

export interface Blow {
  x: number;
  y: number;
  z: number;
  dirX?: number;
  dirY?: number;
  dirZ?: number;
  power: number;
  tall: number;
}

const STEEL: V = [1, 0.7, 0.4];
const SOFT = 0.6;
const SHUNNED = 1.2;

export class Blows {
  readonly #glints: Glints;
  readonly #lamps: Lamps;
  readonly #masses: Masses;
  readonly #dice: Dice;

  constructor(glints: Glints, lamps: Lamps, masses: Masses, dice: Dice) {
    this.#glints = glints;
    this.#lamps = lamps;
    this.#masses = masses;
    this.#dice = dice;
  }

  strike(blow: Blow, eye: Vector3): void {
    const { x, y, z, dirX = 0, dirZ = 0, power, tall } = blow;
    const [ex, ey, ez] = [eye.x - x, eye.y - y, eye.z - z];
    const far = Math.max(1, Math.hypot(ex, ey, ez));
    const out = Math.min(tall * 0.18, far * 0.3) / far;
    const at: V = [x + ex * out, y + ey * out, z + ez * out];
    const force = power ** SOFT;
    this.#glints.flare({
      at,
      size: tall * (0.03 + 0.6 * force),
      secs: 0.05 + 0.04 * force,
      ahead: tall * 0.4,
    });
    this.#lamps.add(at, STEEL, tall * tall * (0.7 + 2.6 * force), 0.12 + 0.05 * force);
    this.#fan(blow, at, [ex / far, ey / far, ez / far]);
    this.#spray(blow, at);
    this.#masses.puff({
      x,
      y,
      z,
      size: tall * (0.1 + 0.11 * force),
      driftX: dirX * 7,
      driftY: 2,
      driftZ: dirZ * 7,
      tone: "rust",
    });
  }

  #fan({ dirX = 0, dirY = 0, dirZ = 0, power, tall }: Blow, at: V, to: V): void {
    const dice = this.#dice;
    const count = 9 + 82 * power ** 0.8;
    const pace = tall * (1.5 + 1.5 * power ** SOFT);
    for (let n = 0; n < count; n++) {
      const [dx, dy, dz] = dice.way();
      const led = dice.roll(0.25, 1);
      const k = pace * dice.roll(0.4, 1.15);
      const way: V = [
        (dirX * led + dx * 0.72) * k,
        (dirY * led + dy * 0.72 + 0.34) * k,
        (dirZ * led + dz * 0.72) * k,
      ];
      const closing = Math.max(0, way[0] * to[0] + way[1] * to[1] + way[2] * to[2]) * SHUNNED;
      this.#glints.spark({
        at: [at[0] + dx * 0.8, at[1] + dy * 0.8, at[2] + dz * 0.8],
        way: [way[0] - to[0] * closing, way[1] - to[1] * closing, way[2] - to[2] * closing],
        size: tall * dice.roll(0.0055, 0.0085) * (0.8 + 0.4 * power),
        secs: dice.roll(0.5, 1.2) * (0.6 + 0.4 * power ** SOFT),
        drag: 1.2,
        fall: 30,
        trace: 0.085,
        soot: 0.42,
      });
    }
  }

  #spray({ power, tall }: Blow, at: V): void {
    const dice = this.#dice;
    const count = 12 + 60 * power;
    for (let n = 0; n < count; n++) {
      const [dx, dy, dz] = dice.way();
      const k = tall * dice.roll(0.8, 3.6);
      this.#glints.spark({
        at,
        way: [dx * k, (dy + 0.15) * k, dz * k],
        size: tall * dice.roll(0.0022, 0.004),
        secs: dice.roll(0.12, 0.42),
        drag: 3,
        trace: 0.05,
      });
    }
  }
}

import { Spring } from "#/cast/index.ts";
import type { Rig } from "#/cast/index.ts";
import type { Effects } from "#/effects/index.ts";
import { beatOf } from "./beat.ts";
import type { Motion } from "./motion.ts";
import type { Stance } from "./stance.ts";

const STRIDE = 19;

export class Plain implements Motion {
  readonly #rig: Rig;
  readonly #effects: Effects;
  readonly #lean = new Spring(60, 0.5);
  #gone = 0;

  constructor(rig: Rig, effects: Effects) {
    this.#rig = rig;
    this.#effects = effects;
  }

  pose(stance: Stance, secs: number): void {
    const { bones } = this.#rig;
    const speed = Math.hypot(stance.vx, stance.vz) / stance.size;
    const strides = Math.floor(this.#gone / STRIDE);
    this.#gone += speed * secs;
    if (Math.floor(this.#gone / STRIDE) > strides) this.#trod(stance);
    const { windup, hold, recover } = beatOf(stance);
    const thrust = windup * 0.25 + hold * 0.5 - recover * 0.75;
    const lean = this.#lean.to(speed * 0.004 + thrust, secs);
    bones.root!.rotation.z = -lean - Math.min(1, stance.fallen * 1.4) * 1.3;
    bones.root!.position.y = Math.abs(Math.sin(this.#gone * 0.16)) * 0.8;
  }

  flinch(_: number, power: number): void {
    this.#lean.kick(-power * 0.01);
  }

  #trod({ x, z, size }: Stance): void {
    this.#effects.puff({ x, y: 1, z, size: 5 * size, tone: "earth", secs: 1.4 });
    this.#effects.thud(x, z, size);
  }

  reset(): void {
    this.#gone = 0;
  }
}

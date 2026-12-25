import { Kitchen, Session } from "#/play/index.ts";
import { AKA, SHIRO, TICKS } from "#/rules/index.ts";
import type { ArenaId } from "#/rules/index.ts";
import type { Stage } from "#/stage/index.ts";
import { chase } from "#/math.ts";

const WARM = 24 * TICKS;

export class Attract {
  readonly #arena: ArenaId;
  #kitchen!: Kitchen;
  #session!: Session;
  #at = { x: 0, z: 0 };
  #clock = 0;

  constructor(arena: ArenaId) {
    this.#arena = arena;
    this.#serve();
  }

  #serve(): void {
    const kitchen = new Kitchen({
      arena: this.#arena,
      seed: Math.floor(Math.random() * 1e9),
      you: 0,
      seats: [
        { side: AKA, hero: "ebi", temper: "keen", human: false },
        { side: SHIRO, hero: "negi", temper: "keen", human: false },
      ],
    });
    kitchen.onRoom((card) => {
      this.#session = new Session(kitchen, card, () => {
        throw new Error("見物の席は動かせない");
      });
    });
    this.#kitchen = kitchen;
    this.#clock = 0;
    for (let tick = 0; tick < WARM; tick++) kitchen.step(0);
  }

  play(stage: Stage, now: number, secs: number): void {
    if (this.#clock === 0 || now - this.#clock > 500) this.#clock = now - 1000 / TICKS;
    while (now - this.#clock >= 1000 / TICKS) {
      this.#clock += 1000 / TICKS;
      this.#kitchen.step(now);
    }
    const scene = this.#session.frame(now);
    if (!scene) return;
    if (scene.flow.phase === "over") {
      this.#serve();
      return;
    }
    const up = scene.heroes.filter((hero) => hero.hp > 0);
    const x = up.reduce((sum, hero) => sum + hero.x, 0) / Math.max(1, up.length);
    const z = up.reduce((sum, hero) => sum + hero.z, 0) / Math.max(1, up.length);
    this.#at.x = chase(this.#at.x, x, 1.6, secs);
    this.#at.z = chase(this.#at.z, z, 1.6, secs);
    const upright = window.innerHeight > window.innerWidth;
    stage.play(scene, secs, {
      x: this.#at.x,
      y: 1,
      z: this.#at.z,
      far: upright ? 40 : 32,
      pitch: 0.5 + Math.sin(now * 0.00017) * 0.12,
      turn: Math.sin(now * 0.00011) * 0.7,
      fov: 32,
      right: upright ? 0 : 0.16,
      up: upright ? 0.2 : 0.04,
    });
  }
}

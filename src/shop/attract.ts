import { Screening, Session } from "#/play/index.ts";
import { TICKS } from "#/rules/index.ts";
import type { Stage } from "#/stage/index.ts";
import { chase } from "#/math.ts";

const STEP = 1000 / TICKS;
const WARM = 24_000;

export class Attract {
  #screening!: Screening;
  #session!: Session;
  #at = { x: 0, z: 0 };
  #clock = 0;

  constructor() {
    this.#serve();
  }

  #serve(): void {
    const screening = new Screening({ seed: Math.floor(Math.random() * 1e9), temper: "keen" }, 0);
    screening.host.onRoom((card) => {
      this.#session = new Session(screening.host, card, () => {
        throw new Error("見物の席は動かせない");
      });
    });
    this.#screening = screening;
    this.#clock = 0;
    while (this.#clock < WARM) {
      this.#clock += STEP;
      screening.beat(this.#clock);
    }
  }

  play(stage: Stage, secs: number): void {
    this.#clock += secs * 1000;
    this.#screening.beat(this.#clock);
    const scene = this.#session.frame(this.#clock);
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
      pitch: 0.5 + Math.sin(this.#clock * 0.00017) * 0.12,
      turn: Math.sin(this.#clock * 0.00011) * 0.7,
      fov: 32,
      right: upright ? 0 : 0.16,
      up: upright ? 0.2 : 0.04,
    });
  }
}

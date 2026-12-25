import { Screening, Session } from "#/play/index.ts";
import type { Scene } from "#/play/index.ts";
import { TICKS } from "#/rules/index.ts";
import type { Stage } from "#/stage/index.ts";
import { chase, gap } from "#/math.ts";
import { calm } from "./dolly.ts";
import type { Dolly } from "./dolly.ts";
import { framing } from "./space.ts";
import type { Space } from "./space.ts";

const STEP = 1000 / TICKS;
const WARM = 24_000;
const FIELD = { wide: 22, high: 12 };
const FOV = 32;
const NEAR = 13;
const STREET = { x: 0, y: 24, z: 0, pitch: 0.13, turn: 0 };
const FRONTAGE = { size: { wide: 373, high: 190 }, fov: 34 };
const WINDOW = { size: { wide: 286, high: 170 }, fov: 60 };
const LOOK = 6;
const COME = 7;
const STAY = 26;
const PART = 5;

function thickOf({ heroes }: Scene): { x: number; z: number } {
  const up = heroes.filter((hero) => hero.out <= 0);
  const groups = up.map((hero) =>
    up.filter((other) => gap(hero.x, hero.z, other.x, other.z) < NEAR),
  );
  const [thick = []] = groups.toSorted((a, b) => b.length - a.length);
  const share = 1 / Math.max(1, thick.length);
  return {
    x: thick.reduce((sum, hero) => sum + hero.x * share, 0),
    z: thick.reduce((sum, hero) => sum + hero.z * share, 0),
  };
}

export class Attract {
  #screening!: Screening;
  #session!: Session;
  readonly #dolly: Dolly;
  #at = { x: 0, z: 0 };
  #clock = 0;
  #close = false;
  #since = Number.NEGATIVE_INFINITY;

  constructor(dolly: Dolly) {
    this.#dolly = dolly;
    this.#serve();
  }

  reveal(): void {
    this.#since = -LOOK;
  }

  #wander(secs: number): void {
    this.#since += secs;
    if (calm.matches || this.#since < (this.#close ? COME + STAY : 0)) return;
    this.#close = !this.#close;
    this.#since = this.#close ? 0 : -PART - LOOK;
    this.#dolly.leave(this.#close ? COME : PART);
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

  play(stage: Stage, secs: number, space: Space): void {
    this.#clock += secs * 1000;
    this.#screening.beat(this.#clock);
    const scene = this.#session.frame(this.#clock);
    if (!scene) return;
    if (scene.flow.phase === "over") {
      this.#serve();
      return;
    }
    this.#wander(secs);
    const { x, z } = thickOf(scene);
    this.#at.x = chase(this.#at.x, x, 1.2, secs);
    this.#at.z = chase(this.#at.z, z, 1.2, secs);
    const { size, fov } = space.width < window.innerWidth ? FRONTAGE : WINDOW;
    const goal = this.#close
      ? {
          x: this.#at.x,
          y: 1,
          z: this.#at.z,
          pitch: 0.56 + Math.sin(this.#clock * 0.00017) * 0.12,
          turn: Math.sin(this.#clock * 0.00011) * 0.7,
          ...framing(space, FIELD, FOV),
        }
      : { ...STREET, ...framing(space, size, fov) };
    stage.play(scene, secs, this.#dolly.toward(goal, secs));
  }
}

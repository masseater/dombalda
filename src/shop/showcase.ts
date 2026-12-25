import { chase } from "#/math.ts";
import { SHOWN } from "#/menus/index.ts";
import { Rehearsal, trialOf } from "#/reel/index.ts";
import type { HeroId, Slot } from "#/rules/index.ts";
import type { Stage } from "#/stage/index.ts";
import type { Dolly } from "./dolly.ts";
import { framing } from "./space.ts";
import type { Space } from "./space.ts";

const FROM = 1000;
const LASTS = 5600;
const FIELD = { wide: 11, high: 7.4 };
const MARGIN = 2.6;
const FOV = 30;

export class Showcase {
  readonly #dolly: Dolly;
  #hero: HeroId = "ebi";
  #slot: Slot = SHOWN[0];
  #pinned = false;
  #trial = new Rehearsal(trialOf("ebi", SHOWN[0]));
  #clock = FROM;
  #at = 0;
  #wide = FIELD.wide;

  constructor(dolly: Dolly) {
    this.#dolly = dolly;
  }

  #start(slot: Slot): void {
    this.#slot = slot;
    this.#trial = new Rehearsal(trialOf(this.#hero, slot));
    this.#clock = FROM;
  }

  show(hero: HeroId, slot?: Slot): void {
    this.#hero = hero;
    this.#pinned = slot !== undefined;
    this.#start(slot ?? SHOWN[0]);
  }

  play(stage: Stage, secs: number, space: Space): Slot {
    this.#clock += secs * 1000;
    if (this.#clock > LASTS)
      this.#start(
        this.#pinned
          ? this.#slot
          : SHOWN[(SHOWN.findIndex((slot) => slot === this.#slot) + 1) % SHOWN.length]!,
      );
    this.#trial.beat(this.#clock);
    const scene = this.#trial.session.frame(this.#clock);
    if (!scene) return this.#slot;
    const [mine = { x: 0 }, foe = { x: 0 }] = scene.heroes;
    this.#at = chase(this.#at, (mine.x + foe.x) / 2, 3, secs);
    const span = Math.abs(mine.x - foe.x) + 2 * MARGIN;
    this.#wide = chase(this.#wide, Math.max(FIELD.wide, span), 3, secs);
    const goal = {
      x: this.#at,
      y: 1.4,
      z: 0,
      pitch: 0.46,
      turn: 0,
      ...framing(space, { ...FIELD, wide: this.#wide }, FOV),
    };
    stage.play(scene, secs, this.#dolly.toward(goal, secs));
    return this.#slot;
  }
}

import { Tableau } from "#/play/index.ts";
import { AKA, TICKS } from "#/rules/index.ts";
import type { ArenaId, HeroId } from "#/rules/index.ts";
import type { Stage } from "#/stage/index.ts";

export class Showcase {
  readonly #tableau: Tableau;
  hero: HeroId = "ebi";

  constructor(arena: ArenaId) {
    this.#tableau = new Tableau(arena);
  }

  play(stage: Stage, now: number, secs: number): void {
    const upright = window.innerHeight > window.innerWidth;
    const cooked = 62 + Math.sin(now * 0.0006) * 34;
    stage.play(
      this.#tableau.at((now * TICKS) / 1000, [
        {
          hero: this.hero,
          side: AKA,
          x: -9,
          z: 2,
          face: 0.75 + Math.sin(now * 0.0005) * 0.35,
          done: cooked,
        },
      ]),
      secs,
      {
        x: -9,
        y: 1.7,
        z: 2,
        far: upright ? 19 : 15,
        pitch: 0.36,
        turn: 0,
        fov: 30,
        right: upright ? 0 : 0.2,
        up: upright ? 0.26 : 0,
      },
    );
  }
}

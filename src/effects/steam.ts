import { Group } from "three/webgpu";
import { Flock, Stance } from "#/flock/index.ts";
import { paintOf } from "#/gloss/index.ts";
import { joined, tube } from "#/mold/index.ts";
import type { Cast, Coat } from "#/mold/index.ts";
import { kitOf } from "#/heroes/index.ts";
import { doneOf, MARK } from "#/rules/index.ts";
import type { HeroState } from "#/rules/index.ts";

const WHITE: Coat = { raw: paintOf(0xfffdf4), done: paintOf(0xfffdf4), shine: 1.2 };

function wisps(way: number): Cast {
  return joined(
    [-0.62, 0, 0.62].map((x, at) =>
      tube(
        (v) => [
          x + Math.sin(v * 6.1 + (way > 0 ? 0 : Math.PI)) * 0.19,
          v * (at === 1 ? 1.5 : 1.15),
          0,
        ],
        (v) => 0.12 * Math.sin(Math.min(1, 0.14 + v * 0.8) * Math.PI) ** 0.6,
        () => WHITE,
        8,
        18,
      ),
    ),
  );
}

export class Steam {
  readonly root = new Group();
  readonly #poses = [new Flock(wisps(1), 10), new Flock(wisps(-1), 10)] as const;
  readonly #turn: () => number;
  readonly #stance = new Stance();

  constructor(turn: () => number) {
    this.#turn = turn;
    this.root.add(...this.#poses.map((flock) => flock.mesh));
  }

  draw(heroes: readonly HeroState[], clock: number): void {
    for (const flock of this.#poses) flock.begin();
    for (const hero of heroes) {
      if (hero.out > 0 || hero.marks & MARK.dive || doneOf(hero.done) !== "prime") continue;
      const step = Math.floor(clock * 4 + hero.id) % 2;
      this.#stance.at(hero.x, hero.lift + kitOf(hero.hero).body.high - 0.9, hero.z);
      this.#stance.turn(-this.#turn()).size(1.1);
      this.#poses[step]!.add(this.#stance.matrix, hero.side);
    }
    for (const flock of this.#poses) flock.end();
  }
}

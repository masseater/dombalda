import "./hud.css";
import type { Cue, HeroState, OwnState, Slot, Snapshot } from "#/rules/index.ts";
import { make, mark } from "#/signs/index.ts";
import { Board } from "./board.ts";
import { Guide } from "./guide.ts";
import { Plates } from "./plates.ts";
import type { Placed } from "./plates.ts";
import { Route } from "./route.ts";
import { Scale } from "./scale.ts";
import { Signs } from "./signs.ts";

export class Hud {
  readonly root = make("div", "hud");
  readonly #route = new Route();
  readonly #scale = new Scale();
  readonly #signs = new Signs();
  readonly #plates = new Plates();
  readonly #board = new Board();
  readonly #guide = new Guide();

  constructor() {
    this.root.append(
      this.#plates.root,
      this.#route.root,
      this.#board.root,
      this.#board.feed,
      this.#guide.root,
      make("div", "deck", this.#scale.root, this.#signs.root),
    );
  }

  get buttons(): ReadonlyMap<Slot, HTMLElement> {
    return this.#signs.buttons;
  }

  hear(cues: readonly Cue[], now: Snapshot, you: number): void {
    this.#board.hear(cues, now, you);
  }

  show(
    now: Snapshot,
    me: HeroState & OwnState,
    turn: number,
    above: (id: number) => Placed | undefined,
    secs: number,
  ): void {
    this.#route.show(now, me.id);
    this.#scale.show(me);
    this.#signs.show(me);
    this.#guide.show(now, me, turn);
    this.#plates.show(now.heroes, me.id, above, secs);
    this.#board.ripen(this.#signs.ripe, secs);
    this.#board.step(secs);
    mark(this.root, "fallen", me.out > 0);
  }
}

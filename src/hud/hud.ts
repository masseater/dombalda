import type { Pilot } from "#/controls/index.ts";
import type { Lag, Scene } from "#/play/index.ts";
import { TICKS } from "#/rules/index.ts";
import { Board } from "./board.ts";
import { Calls } from "./calls.ts";
import { Hints } from "./hints.ts";
import { make, mark, write } from "./make.ts";
import { Overlay } from "./overlay.ts";
import type { Lens } from "./overlay.ts";
import "./hud.css";

export type Helm = Pick<Pilot, "touch" | "device" | "pick">;

export class Hud {
  readonly root = make("div", "hud");
  readonly #overlay = new Overlay();
  readonly #board: Board;
  readonly #calls = new Calls();
  readonly #hints = new Hints();
  readonly #helm: Helm;
  readonly #link = make("div", "link");

  constructor(helm: Helm) {
    this.#helm = helm;
    this.#board = new Board(helm.touch.buttons, (choice) => {
      helm.pick(choice);
    });
    this.root.append(
      this.#overlay.canvas,
      helm.touch.root,
      this.#board.root,
      this.#calls.root,
      this.#calls.feed,
      this.#hints.root,
      this.#link,
    );
  }

  fit(width: number, height: number, ratio: number): void {
    this.#overlay.fit(width, height, ratio);
  }

  draw(scene: Scene, lens: Lens, now: number, lag?: Lag): void {
    const clock = scene.tick / TICKS;
    const device = this.#helm.device;
    this.root.dataset["device"] = device;
    for (const cue of scene.cues) {
      this.#overlay.hear(cue, scene, clock);
      this.#calls.hear(cue, scene);
    }
    this.#overlay.draw(scene, lens, clock);
    this.#board.draw(scene, device);
    this.#calls.draw(now);
    this.#hints.draw(scene, device, clock);
    if (!lag || lag.ping === 0) return;
    write(this.#link, Math.round(lag.ping).toString() + "ms");
    mark(this.#link, "link-slow", lag.ping > 140);
  }

  close(): void {
    this.root.remove();
  }
}

import { kitOf } from "#/heroes/index.ts";
import { make, mark, sign, write, yen } from "#/paper/index.ts";
import type { Faces } from "#/paper/index.ts";
import type { Scene } from "#/play/index.ts";
import { MARK } from "#/rules/index.ts";
import type { Cue } from "#/rules/index.ts";
import { Recap } from "./recap.ts";

export class Fallen {
  readonly root = make("div", "fallen");
  readonly #faces: Faces;
  readonly #recap = new Recap();
  readonly #culprit = make("img", "fallen-face");
  readonly #thing = make("div", "fallen-thing");
  readonly #title = make("b", "fallen-by");
  readonly #lines = make("div", "fallen-lines");
  readonly #loss = make("span", "fallen-loss");
  readonly #left = make("b", "fallen-left");
  #price = 0;
  #killer = -1;
  #down = false;

  constructor(faces: Faces) {
    this.#faces = faces;
    this.#culprit.alt = "";
    this.root.append(
      make("div", "fallen-photo", this.#culprit, this.#thing),
      make("div", "fallen-bill", this.#title, this.#lines, this.#loss),
      this.#left,
    );
  }

  hear(cue: Cue, scene: Scene): void {
    if (cue.kind === "fall" && cue.to === scene.you) this.#killer = cue.by;
    this.#recap.hear(cue, scene);
  }

  #print(scene: Scene): void {
    const me = scene.me!;
    const caught = (me.marks & MARK.held) > 0;
    const blamed = this.#recap.blame(scene);
    const killer = caught
      ? undefined
      : (scene.heroes.find((hero) => hero.id === this.#killer) ?? blamed[0]?.hero);
    const thing = caught ? "hashi" : killer ? undefined : blamed[0]?.sign;
    mark(this.root, "faceless", thing !== undefined);
    this.#thing.replaceChildren(...(thing ? [sign(thing)] : []));
    const shown = killer ?? me;
    this.#faces.show(this.#culprit, shown.hero, shown.side);
    write(
      this.#title,
      caught ? "箸" : killer ? kitOf(killer.hero).name : (blamed[0]?.what ?? "煮くずれ"),
    );
    this.#lines.replaceChildren(
      ...(caught ? [] : blamed).map(({ hero, what, harm }) =>
        make(
          "span",
          "fallen-line",
          make("span", "", hero && hero !== killer ? `${kitOf(hero.hero).name} ${what}` : what),
          make("b", "", harm.toString()),
        ),
      ),
    );
    const lost = this.#price - me.price;
    write(this.#loss, lost > 0 ? `${yen(this.#price)} − ${yen(lost)}` : "");
  }

  draw(scene: Scene): void {
    const me = scene.me;
    const down = me !== undefined && me.out > 0 && scene.flow.phase !== "over";
    mark(this.root, "shown", down);
    if (down) {
      if (!this.#down) this.#print(scene);
      write(this.#left, Math.ceil(me.out).toString());
    } else if (me) {
      this.#price = me.price;
      this.#killer = -1;
    }
    this.#down = down;
  }
}

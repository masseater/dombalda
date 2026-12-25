import { make, sign, yen } from "#/paper/index.ts";
import type { Faces } from "#/paper/index.ts";
import type { Scene } from "#/play/index.ts";
import type { Cue, HeroState, Side } from "#/rules/index.ts";

export type Mood = "plain" | "good" | "bad";

const LASTS = 7000;
const MOST = 4;

export class Feed {
  readonly root = make("div", "feed");
  readonly #faces: Faces;

  constructor(faces: Faces) {
    this.#faces = faces;
    this.root.setAttribute("role", "log");
  }

  #face(hero: HeroState, name = ""): HTMLImageElement {
    const image = make("img", "slip-face " + name);
    image.alt = "";
    this.#faces.show(image, hero.hero, hero.side);
    return image;
  }

  print(mood: Mood, ...inner: (Node | string)[]): void {
    const slip = make("div", "slip slip-" + mood, ...inner);
    this.root.prepend(slip);
    while (this.root.children.length > MOST) this.root.lastElementChild!.remove();
    window.setTimeout(() => {
      slip.remove();
    }, LASTS);
  }

  hear(cue: Cue, scene: Scene, mine: Side): void {
    const heroOf = (id: number) => scene.heroes.find((hero) => hero.id === id);
    if (cue.kind === "fall") {
      const eaten = heroOf(cue.to);
      if (!eaten) return;
      const by = heroOf(cue.by);
      const helpers = scene.heroes.filter((hero) => cue.aid & (1 << hero.id));
      this.print(
        eaten.side === mine ? "bad" : "good",
        ...(by ? [this.#face(by)] : []),
        ...helpers.map((hero) => this.#face(hero, "slip-aid")),
        make("span", "slip-eaten", this.#face(eaten)),
        make("b", "slip-price", yen(cue.price)),
      );
    } else if (cue.kind === "hashi" && cue.stage === "snap") {
      const caught = scene.heroes.filter((hero) => hero.id === cue.prey);
      for (const hero of caught)
        this.print(
          hero.side === mine ? "bad" : "good",
          sign("hashi", "slip-sign"),
          make("span", "slip-eaten", this.#face(hero)),
          make("b", "slip-price", yen(hero.price)),
        );
    } else if (cue.kind === "break") {
      const post = scene.posts.find((each) => each.id === cue.to);
      if (!post) return;
      const by = heroOf(cue.by);
      this.print(
        post.side === mine ? "bad" : "good",
        ...(by ? [this.#face(by)] : []),
        make("span", "slip-eaten", sign(post.post, "slip-sign")),
      );
    }
  }
}

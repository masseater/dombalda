import "./title.css";
import { kitOf } from "#/heroes/index.ts";
import { HEROES, TEMPERS } from "#/rules/index.ts";
import type { HeroId, TemperId } from "#/rules/index.ts";
import {
  ARROW,
  backOf,
  bodyOf,
  drawing,
  limitOf,
  make,
  mark,
  PAIR,
  Picks,
  pressed,
  WRENCH,
} from "#/signs/index.ts";

export interface Choice {
  hero: HeroId;
  temper: TemperId;
}

export interface Wishes {
  hero: (hero: HeroId) => void;
  temper: (temper: TemperId) => void;
  depart: () => void;
  friends: () => void;
  options: () => void;
}

const LIMITS: Record<TemperId, string> = { easy: "徐行", plain: "並走", keen: "暴走" };

export class Title {
  readonly root: HTMLElement;
  readonly #beasts: Picks<HeroId>;
  readonly #limits: Picks<TemperId>;
  readonly #led = make("p", "led", "まもなく発車します");
  readonly #depart: HTMLButtonElement;

  constructor(root: HTMLElement, wishes: Wishes) {
    this.root = root;
    this.#beasts = new Picks(
      "beasts",
      "巨獣",
      HEROES,
      (hero) => [drawing("ring", bodyOf(hero)), make("b", "", kitOf(hero).name)],
      wishes.hero,
    );
    for (const hero of HEROES) this.#beasts.door(hero).dataset["line"] = hero;
    this.#limits = new Picks(
      "limits",
      "強さ",
      TEMPERS,
      (temper) => [
        make("i", "leaf", make("i", "face"), drawing("back", backOf(temper))),
        make("b", "", LIMITS[temper]),
      ],
      wishes.temper,
    );
    this.#depart = pressed("depart", wishes.depart, "出発", drawing("arrow", ARROW));
    const options = pressed("options", wishes.options, drawing("", WRENCH));
    options.setAttribute("aria-label", "設定");
    const transfer = make("div", "transfer", make("b", "heading", "のりかえ"), this.#beasts.root);
    const friends = pressed("friends", wishes.friends, drawing("", PAIR), "友だちと");
    root.append(
      options,
      this.#led,
      make("div", "yard", transfer, this.#limits.root, make("div", "ways", friends, this.#depart)),
    );
  }

  show({ hero, temper }: Choice): void {
    this.root.dataset["line"] = hero;
    this.#beasts.show(hero);
    this.#limits.show(temper);
    for (const each of TEMPERS)
      this.#limits.door(each).querySelector(".face")!.innerHTML = limitOf(each, hero);
  }

  waits(on: boolean): void {
    mark(this.root, "waiting", on);
    this.#depart.disabled = on;
  }
}

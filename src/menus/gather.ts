import { kitOf } from "#/heroes/index.ts";
import { make } from "#/hud/index.ts";
import type { RoomCard } from "#/net/index.ts";
import { HEROES } from "#/rules/index.ts";
import type { HeroId, Move } from "#/rules/index.ts";
import "./menus.css";

const TRAITS: Record<HeroId, string> = { ebi: "近づいて戦う", negi: "離れて撃つ" };

function skill(key: string, move: Move): HTMLElement {
  return make(
    "li",
    "skill",
    make("b", "skill-glyph", move.glyph),
    make("span", "skill-text", make("b", "", move.name), make("span", "", move.note)),
    make("kbd", "skill-key", key),
  );
}

export class Gather {
  readonly root = make("div", "gather");
  readonly #seats = make("div", "seats");
  readonly #left = make("b", "gather-left");
  readonly #code = make("p", "gather-code");
  readonly #menu = make("div", "dishes");
  readonly #card = make("div", "price-card");
  readonly #go = make("button", "go", "この具で行く");
  readonly #cards = new Map<HeroId, HTMLElement>();
  readonly #show: (hero: HeroId) => void;
  #hero: HeroId | undefined;
  #until = 0;
  #timer = 0;

  constructor(
    choose: (hero: HeroId) => void,
    ready: () => void,
    leave: () => void,
    show: (hero: HeroId) => void,
  ) {
    this.#show = show;
    for (const hero of HEROES) {
      const kit = kitOf(hero);
      const card = make(
        "button",
        "dish-card",
        make("b", "dish-name", kit.name),
        make("span", "dish-trait", TRAITS[hero]),
      );
      card.addEventListener("click", () => {
        choose(hero);
        this.#pick(hero);
      });
      this.#cards.set(hero, card);
      this.#menu.append(card);
    }
    this.#go.addEventListener("click", () => {
      this.#go.disabled = true;
      ready();
    });
    const back = make("button", "back", "戻る");
    back.addEventListener("click", leave);
    this.#timer = window.setInterval(() => {
      this.#count();
    }, 200);
    this.root.append(
      make("div", "gather-head", back, make("h2", "", "具をえらぶ"), this.#left),
      this.#menu,
      this.#card,
      make("div", "gather-foot", this.#seats, this.#code, this.#go),
    );
  }

  #pick(hero: HeroId): void {
    if (hero === this.#hero) return;
    this.#hero = hero;
    for (const [id, card] of this.#cards) card.classList.toggle("chosen", id === hero);
    const kit = kitOf(hero);
    this.#card.replaceChildren(
      make("h3", "", kit.name),
      make("p", "kit-line", kit.line),
      make(
        "ul",
        "skills",
        skill("左クリック", kit.attack[0]!),
        skill("Q", kit.a),
        skill("E", kit.b),
        skill("R", kit.ult),
      ),
    );
    this.#show(hero);
  }

  #count(): void {
    const left = Math.ceil((this.#until - performance.now()) / 1000);
    this.#left.textContent = left > 0 ? "あと" + left.toString() + "秒" : "";
  }

  close(): void {
    window.clearInterval(this.#timer);
  }

  draw(card: RoomCard): void {
    const you = card.seats[card.you];
    if (you) this.#pick(you.hero);
    this.#until = card.left > 0 ? performance.now() + card.left * 1000 : 0;
    this.#count();
    this.#code.textContent = card.code ? "合言葉 " + card.code : "";
    this.#seats.replaceChildren(
      ...card.seats.map((seat) =>
        make(
          "span",
          "seat seat-" + (seat.side === 0 ? "aka" : "shiro") + (seat.ready ? " seat-ready" : ""),
          seat.id === card.you ? "あなた" : seat.human ? seat.name || "客" : "AI",
          make("b", "", kitOf(seat.hero).name),
        ),
      ),
    );
  }
}

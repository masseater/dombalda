import { kitOf } from "#/heroes/index.ts";
import { make } from "#/hud/index.ts";
import type { Ask, RoomCard } from "#/net/index.ts";
import { AKA, HEROES, TEMPERS } from "#/rules/index.ts";
import type { HeroId, Move, Side, TemperId } from "#/rules/index.ts";
import "./menus.css";

const HEAT: Record<TemperId, string> = { easy: "甘口", plain: "中辛", keen: "激辛" };

function skill(key: string, move: Move): HTMLElement {
  return make(
    "li",
    "skill",
    make("b", "skill-glyph", move.glyph),
    make("span", "skill-text", make("b", "", move.name), make("span", "", move.note)),
    make("kbd", "skill-key", key),
  );
}

interface Clerk {
  ask(ask: Ask): void;
  leave(): void;
  invite: (() => Promise<string>) | undefined;
  show(hero: HeroId): void;
  portrait(hero: HeroId, side: Side): Promise<string>;
}

export class Gather {
  readonly root = make("div", "gather");
  readonly #clerk: Clerk;
  readonly #seats = make("div", "seats");
  readonly #heat = make("div", "heat");
  readonly #menu = make("div", "dishes");
  readonly #card = make("div", "price-card");
  readonly #go = make("button", "go", "この具で行く");
  readonly #cross = make("button", "back", "色を替える");
  readonly #invite = make("button", "back", "友だちを呼ぶ");
  readonly #cards = new Map<HeroId, HTMLElement>();
  readonly #heats = new Map<TemperId, HTMLButtonElement>();
  #hero: HeroId | undefined;

  constructor(clerk: Clerk) {
    this.#clerk = clerk;
    for (const hero of HEROES) this.#menu.append(this.#dish(hero));
    for (const temper of TEMPERS) {
      const button = make("button", "heat-pick", HEAT[temper]);
      button.addEventListener("click", () => {
        clerk.ask({ kind: "temper", temper });
      });
      this.#heats.set(temper, button);
      this.#heat.append(button);
    }
    this.#go.addEventListener("click", () => {
      clerk.ask({ kind: "ready" });
    });
    this.#cross.addEventListener("click", () => {
      clerk.ask({ kind: "side" });
    });
    this.#invite.hidden = !clerk.invite;
    this.#invite.addEventListener("click", () => {
      void this.#call();
    });
    const back = make("button", "back", "戻る");
    back.addEventListener("click", () => {
      clerk.leave();
    });
    this.root.append(
      make("div", "gather-head", back, make("h2", "", "具をえらぶ"), this.#heat),
      this.#menu,
      this.#card,
      make("div", "gather-foot", this.#seats, this.#cross, this.#invite, this.#go),
    );
  }

  #dish(hero: HeroId): HTMLElement {
    const kit = kitOf(hero);
    const photo = make("img", "dish-photo");
    photo.alt = "";
    void this.#clerk.portrait(hero, AKA).then((src) => {
      photo.src = src;
    });
    const card = make("button", "dish-card", photo, make("b", "dish-name", kit.name));
    card.addEventListener("click", () => {
      this.#clerk.ask({ kind: "hero", hero });
    });
    this.#cards.set(hero, card);
    return card;
  }

  async #call(): Promise<void> {
    this.#invite.disabled = true;
    const code = await this.#clerk.invite!();
    const url = location.origin + location.pathname + "#" + code;
    this.#invite.disabled = false;
    this.#invite.textContent = "合言葉 " + code;
    if (navigator.maxTouchPoints > 0 && "share" in navigator)
      await navigator.share({ title: "DOMBALDA", url }).catch(() => {});
    else await navigator.clipboard.writeText(url).catch(() => {});
  }

  #pick(hero: HeroId): void {
    if (hero === this.#hero) return;
    this.#hero = hero;
    for (const [id, card] of this.#cards) card.classList.toggle("chosen", id === hero);
    const kit = kitOf(hero);
    this.#card.replaceChildren(
      make("h3", "", kit.name, make("span", "dish-trait", kit.trait)),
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
    this.#clerk.show(hero);
  }

  draw(card: RoomCard): void {
    const you = card.seats[card.you]!;
    const host = card.host === card.you;
    this.#pick(you.hero);
    this.#go.disabled = you.ready;
    this.#cross.hidden = !host;
    for (const [temper, button] of this.#heats) {
      button.classList.toggle("chosen", temper === card.temper);
      button.disabled = !host;
    }
    this.#seats.replaceChildren(
      ...card.seats.map((seat) =>
        make(
          "span",
          "seat seat-" + (seat.side === 0 ? "aka" : "shiro") + (seat.ready ? " seat-ready" : ""),
          seat.id === card.you ? "あなた" : seat.human ? seat.name || "友だち" : "CPU",
          make("b", "", kitOf(seat.hero).name),
        ),
      ),
    );
  }
}

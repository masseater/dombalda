import { kitOf } from "#/heroes/index.ts";
import type { Ask, RoomCard, SeatCard } from "#/net/index.ts";
import { button, label, make, mark, sign, tanzaku, write } from "#/paper/index.ts";
import type { Faces } from "#/paper/index.ts";
import { AKA, HEROES, priceOf, SIDES, TEMPERS } from "#/rules/index.ts";
import type { HeroId, Slot, TemperId } from "#/rules/index.ts";
import { HEAT } from "./heat.ts";
import { first, vend } from "./sheet.ts";
import { Skills } from "./skills.ts";

interface Clerk {
  ask: (ask: Ask) => void;
  ready: () => void;
  leave: () => void;
  invite: (() => void) | undefined;
  show: (hero: HeroId, slot?: Slot) => void;
}

class Seat {
  readonly root = make("div", "seat");
  readonly #face = make("img", "photo");
  readonly #name = make("span", "seat-name");

  constructor() {
    this.#face.alt = "";
    this.root.append(this.#face, this.#name);
  }

  draw(seat: SeatCard, you: boolean, faces: Faces): void {
    faces.show(this.#face, seat.hero, seat.side);
    write(this.#name, you ? "あなた" : seat.human ? seat.name || "友だち" : "CPU");
    mark(this.root, "seat-you", you);
    mark(this.root, "seat-ready", seat.ready);
  }
}

export class Gather {
  readonly root = make("div", "room gather");
  readonly machine = make("div", "machine");
  readonly #clerk: Clerk;
  readonly #faces: Faces;
  readonly #strip = make("div", "gather-strip");
  readonly #skills: Skills;
  readonly #dishes = new Map<HeroId, HTMLButtonElement>();
  readonly #heats = new Map<TemperId, HTMLButtonElement>();
  readonly #seats = [0, 1, 2, 3, 4, 5].map(() => new Seat());
  readonly #swap: HTMLButtonElement;
  readonly #go: HTMLButtonElement;
  #hero: HeroId | undefined;

  constructor(clerk: Clerk, faces: Faces) {
    this.#clerk = clerk;
    this.#faces = faces;
    this.#skills = new Skills((slot) => {
      clerk.show(this.#hero!, slot);
    });
    for (const hero of HEROES) this.#dishes.set(hero, this.#dish(hero));
    TEMPERS.forEach((temper, at) => {
      const peppers = Array.from({ length: at + 1 }, () => sign("chili"));
      this.#heats.set(
        temper,
        vend(
          "vend-heat",
          HEAT[temper],
          () => {
            clerk.ask({ kind: "temper", temper });
          },
          "pick",
          make("span", "peppers", ...peppers),
        ),
      );
    });
    this.#swap = button(
      "swap",
      () => {
        clerk.ask({ kind: "side" });
      },
      sign("swap"),
    );
    this.#swap.setAttribute("aria-label", "紅白を替える");
    this.#swap.dataset["tap"] = "pick";
    this.#go = vend("vend-go", "この具で行く", clerk.ready, "ready");
    first(this.#go);
    const back = vend("vend-back", "戻る", clerk.leave, "back");
    const [aka, shiro] = [this.#seats.slice(0, 3), this.#seats.slice(3)];
    this.machine.append(
      this.#skills.root,
      make("div", "rack dishes", ...this.#dishes.values()),
      make(
        "div",
        "crews",
        make("div", "crew-row crew-aka", ...aka.map((seat) => seat.root)),
        this.#swap,
        make("div", "crew-row crew-shiro", ...shiro.map((seat) => seat.root)),
      ),
      make("div", "rack heats", ...this.#heats.values()),
      make(
        "div",
        "rack foot",
        ...(clerk.invite ? [vend("", "友だちを呼ぶ", clerk.invite)] : []),
        this.#go,
      ),
    );
    this.root.append(back, this.#strip, this.machine);
  }

  #dish(hero: HeroId): HTMLButtonElement {
    const photo = make("img", "photo");
    photo.alt = "";
    this.#faces.show(photo, hero, AKA);
    const dish = vend(
      "vend-dish",
      kitOf(hero).name,
      () => {
        this.#clerk.ask({ kind: "hero", hero });
      },
      "pick",
      photo,
    );
    return dish;
  }

  light(slot: Slot): void {
    this.#skills.light(slot);
  }

  draw(card: RoomCard): void {
    const you = card.seats[card.you]!;
    const host = card.host === card.you;
    const alone = card.seats.filter((seat) => seat.human).length === 1;
    if (you.hero !== this.#hero) {
      this.#hero = you.hero;
      const kit = kitOf(you.hero);
      this.#strip.replaceChildren(tanzaku(kit.name, kit.trait, priceOf(kit)));
      this.#skills.serve(you.hero);
      this.#clerk.show(you.hero);
    }
    for (const [hero, dish] of this.#dishes) {
      const taken = card.seats.some(
        (seat) => seat.human && seat.hero === hero && seat.side === you.side && seat !== you,
      );
      mark(dish, "lit", hero === you.hero);
      dish.disabled = taken;
    }
    for (const [temper, heat] of this.#heats) {
      mark(heat, "lit", temper === card.temper);
      heat.disabled = !host;
    }
    this.#swap.disabled = !host;
    const seated = SIDES.flatMap((side) => card.seats.filter((seat) => seat.side === side));
    this.#seats.forEach((seat, at) => {
      seat.draw(seated[at]!, seated[at] === you, this.#faces);
    });
    this.#go.disabled = you.ready;
    write(
      this.#go.querySelector(".vend-name")!,
      you.ready && !alone ? "友だちを待つ" : "この具で行く",
    );
    label(this.root, "side", you.side === AKA ? "aka" : "shiro");
  }
}

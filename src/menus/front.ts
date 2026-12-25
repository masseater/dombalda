import { CODE } from "#/friends/index.ts";
import { kitOf } from "#/heroes/index.ts";
import { make, write } from "#/paper/index.ts";
import type { Faces } from "#/paper/index.ts";
import { AKA, SHIRO } from "#/rules/index.ts";
import type { HeroId, Side } from "#/rules/index.ts";
import { HEAT } from "./heat.ts";
import { first, vend } from "./sheet.ts";
import type { Usual } from "./taste.ts";

const CORNERS: readonly (readonly [Side, readonly HeroId[]])[] = [
  [AKA, ["tofu", "ebi", "gyu"]],
  [SHIRO, ["kani", "negi", "shiitake"]],
];

interface Clerk {
  cook: () => void;
  usual: () => void;
  visit: (code: string) => void;
  stamps: () => void;
  settings: () => void;
}

export class Front {
  readonly root = make("div", "room front");
  readonly #note = make("p", "machine-note");

  constructor(clerk: Clerk, faces: Faces, usual: Usual | undefined) {
    const photo = (hero: HeroId, side: Side) => {
      const image = make("img", "photo");
      image.alt = "";
      faces.show(image, hero, side);
      return image;
    };
    const cook = vend(
      "vend-pot",
      "なべ合戦",
      clerk.cook,
      "press",
      make(
        "span",
        "corners",
        ...CORNERS.map(([side, heroes]) =>
          make("span", "corner", ...heroes.map((hero) => photo(hero, side))),
        ),
      ),
    );
    const slots = make("div", "rack front-slots", cook);
    if (usual) {
      const again = vend(
        "vend-usual",
        "いつもの",
        clerk.usual,
        "ready",
        photo(usual.hero, usual.side),
      );
      again.append(
        make("span", "vend-more", kitOf(usual.hero).name),
        make("span", "vend-more", HEAT[usual.temper]),
      );
      slots.prepend(again);
    }
    first(slots.querySelector("button")!);
    this.#note.setAttribute("role", "status");
    this.root.append(
      make(
        "div",
        "machine",
        make("p", "machine-sign", "食券"),
        slots,
        this.#door(clerk),
        make(
          "div",
          "rack pair",
          vend("", "スタンプ", clerk.stamps),
          vend("", "音と画面", clerk.settings),
        ),
        this.#note,
      ),
    );
  }

  #door(clerk: Clerk): HTMLElement {
    const code = make("input", "code");
    code.name = "code";
    code.maxLength = CODE.length;
    code.placeholder = "合言葉";
    code.setAttribute("aria-label", "合言葉");
    code.autocapitalize = "characters";
    code.autocomplete = "off";
    code.enterKeyHint = "go";
    code.spellcheck = false;
    const enter = vend("vend-enter", "入る", () => {}, "press");
    enter.type = "submit";
    const form = make("form", "rack door", code, enter);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const typed = code.value.trim().toUpperCase();
      if (CODE.pattern.test(typed)) clerk.visit(typed);
      else code.focus();
    });
    return form;
  }

  say(text: string): void {
    write(this.#note, text);
  }
}

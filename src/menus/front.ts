import { CODE } from "#/friends/index.ts";
import { make } from "#/hud/index.ts";
import "./menus.css";

export class Front {
  readonly root = make("div", "front");
  readonly #note = make("p", "front-note");

  constructor(play: () => void, enter: (code: string) => void, dials: HTMLElement) {
    const code = make("input", "code");
    code.maxLength = CODE.length;
    code.placeholder = "合言葉";
    code.autocapitalize = "characters";
    code.spellcheck = false;
    const go = make("button", "code-go", "入る");
    go.addEventListener("click", () => {
      const typed = code.value.trim().toUpperCase();
      if (CODE.pattern.test(typed)) enter(typed);
      else code.focus();
    });
    const start = make(
      "button",
      "vend",
      make("i", "lamp"),
      make("b", "vend-name", "なべ合戦"),
      make("span", "vend-note", "3対3。友だちは2人まで呼べる"),
    );
    start.addEventListener("click", play);
    this.root.append(
      make(
        "div",
        "sign",
        make("h1", "logo", "DOMBALDA"),
        make("p", "logo-sub", "煮えたら、いざ。鴛鴦鍋の陣取り合戦"),
      ),
      make(
        "div",
        "machine",
        make("div", "slots", start),
        make("div", "code-row", code, go),
        dials,
        this.#note,
      ),
    );
  }

  say(text: string): void {
    this.#note.textContent = text;
  }
}

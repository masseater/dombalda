import { make } from "#/hud/index.ts";
import "./menus.css";

export interface Choice {
  mode: "quick" | "solo" | "room";
  code?: string;
}

function button(name: string, note: string, press: () => void): HTMLElement {
  const made = make(
    "button",
    "vend",
    make("i", "lamp"),
    make("b", "vend-name", name),
    make("span", "vend-note", note),
  );
  made.addEventListener("click", press);
  return made;
}

export class Front {
  readonly root = make("div", "front");
  readonly #note = make("p", "front-note");

  constructor(choose: (choice: Choice) => void) {
    const code = make("input", "code");
    code.maxLength = 4;
    code.placeholder = "合言葉";
    code.autocapitalize = "characters";
    code.spellcheck = false;
    const enter = make("button", "code-go", "入る");
    enter.addEventListener("click", () => {
      const typed = code.value.trim().toUpperCase();
      if (typed.length === 4) choose({ mode: "room", code: typed });
      else code.focus();
    });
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
        make(
          "div",
          "slots",
          button("対戦する", "空いた席はAIが入る", () => {
            choose({ mode: "quick" });
          }),
          button("ひとりで", "AIと練習する", () => {
            choose({ mode: "solo" });
          }),
          button("友だちと", "合言葉の鍋を作る", () => {
            choose({ mode: "room" });
          }),
        ),
        make("div", "code-row", code, enter),
        this.#note,
      ),
    );
  }

  say(text: string): void {
    this.#note.textContent = text;
  }
}

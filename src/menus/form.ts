import { make } from "#/paper/index.ts";
import type { Bus } from "#/sound/index.ts";
import type { Taste } from "./taste.ts";

type Choices<T> = readonly (readonly [T, string])[];

const LOUD: Choices<number> = [
  [0, "0"],
  [0.25, "1"],
  [0.5, "2"],
  [0.8, "3"],
  [1, "4"],
];
const BUSES: Record<Bus, string> = { music: "曲", effects: "効果音" };
const DISHES: Choices<number> = [
  [0.88, "小"],
  [1, "中"],
  [1.14, "大"],
];

export class Form {
  readonly root = make("form", "form");
  readonly #change: (taste: Taste) => void;
  #taste: Taste;

  constructor(taste: Taste, touched: boolean, change: (taste: Taste) => void) {
    this.#taste = taste;
    this.#change = change;
    this.root.addEventListener("submit", (event) => {
      event.preventDefault();
    });
    for (const bus of Object.keys(BUSES) as Bus[]) this.#ask(BUSES[bus], bus, LOUD);
    this.#ask("画質", "grade", [
      ["auto", "おまかせ"],
      ["fine", "きれい"],
      ["light", "かるい"],
    ]);
    this.#ask("揺れ", "sway", [
      [true, "あり"],
      [false, "なし"],
    ]);
    this.#ask("色分け", "sight", [
      ["plain", "ふつう"],
      ["clear", "はっきり"],
    ]);
    if (!touched) return;
    this.#ask("ボタン", "dish", DISHES);
    this.#ask("きき手", "hand", [
      ["right", "右"],
      ["left", "左"],
    ]);
    this.#ask("自動でたたく", "auto", [
      [true, "する"],
      [false, "しない"],
    ]);
  }

  #ask<K extends keyof Taste>(name: string, key: K, choices: Choices<Taste[K]>): void {
    const now = this.#taste[key];
    this.root.append(
      make(
        "fieldset",
        "ask",
        make("legend", "", name),
        make(
          "div",
          "ask-row",
          ...choices.map(([value, text]) => {
            const input = make("input", "");
            input.type = "radio";
            input.name = key;
            input.checked = value === now;
            input.addEventListener("change", () => {
              this.#taste = { ...this.#taste, [key]: value };
              this.#change(this.#taste);
            });
            return make("label", "", input, make("span", "", text));
          }),
        ),
      ),
    );
  }
}

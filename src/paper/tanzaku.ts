import { make, yen } from "./make.ts";

export function tanzaku(text: string, note = "", price?: number): HTMLElement {
  return make(
    "div",
    "tanzaku",
    make("b", "", text),
    ...(note ? [make("span", "", note)] : []),
    ...(price === undefined ? [] : [make("em", "", yen(price))]),
  );
}

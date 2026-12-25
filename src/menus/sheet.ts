import { button, make, write } from "#/paper/index.ts";
import type { Sound } from "#/sound/index.ts";

type Tap = Parameters<Sound["tap"]>[0];

const ARMED = 4000;
const TOLD = 1800;

export function vend(
  name: string,
  text: string,
  press: () => void,
  tap: Tap = "press",
  ...more: (Node | string)[]
): HTMLButtonElement {
  const made = button("vend " + name, press, ...more, make("b", "vend-name", text));
  made.dataset["tap"] = tap;
  return made;
}

export function first(door: HTMLElement): HTMLElement {
  door.dataset["first"] = "";
  return door;
}

export function sheet(name: string, ...inner: (Node | string)[]): HTMLElement {
  return make("div", "room dimmed", make("section", "sheet " + name, ...inner));
}

export function twice(door: HTMLButtonElement, warning: string, press: () => void): void {
  const text = door.querySelector(".vend-name")!;
  const plain = text.textContent;
  let timer = 0;
  const calm = () => {
    window.clearTimeout(timer);
    timer = 0;
    text.textContent = plain;
    door.classList.remove("armed");
  };
  door.addEventListener("click", () => {
    if (timer > 0) {
      calm();
      press();
      return;
    }
    text.textContent = warning;
    door.classList.add("armed");
    timer = window.setTimeout(calm, ARMED);
  });
}

export function copier(name: string, url: string): HTMLButtonElement {
  const door = vend(name, "リンクを写す", () => {
    const text = door.querySelector(".vend-name")!;
    void navigator.clipboard.writeText(url).then(() => {
      write(text, "写した");
      window.setTimeout(() => {
        write(text, "リンクを写す");
      }, TOLD);
    });
  });
  return door;
}

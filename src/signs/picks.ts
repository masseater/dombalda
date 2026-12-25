import { make, mark } from "./make.ts";

export function pressed(name: string, press: () => void, ...inner: (Node | string)[]) {
  const button = make("button", `press ${name}`, ...inner);
  button.type = "button";
  button.addEventListener("click", press);
  return button;
}

export class Picks<T extends string> {
  readonly root: HTMLElement;
  readonly #doors: ReadonlyMap<T, HTMLButtonElement>;

  constructor(
    name: string,
    label: string,
    among: readonly T[],
    faces: (each: T) => readonly (Node | string)[],
    pick: (each: T) => void,
  ) {
    this.#doors = new Map(
      among.map((each) => {
        const door = pressed(
          "pick",
          () => {
            pick(each);
          },
          ...faces(each),
        );
        door.setAttribute("role", "radio");
        door.dataset["pick"] = each;
        return [each, door];
      }),
    );
    this.root = make("div", name, ...this.#doors.values());
    this.root.setAttribute("role", "radiogroup");
    this.root.setAttribute("aria-label", label);
  }

  door(each: T): HTMLButtonElement {
    return this.#doors.get(each)!;
  }

  show(picked: T): void {
    for (const [each, door] of this.#doors) {
      mark(door, "picked", each === picked);
      door.setAttribute("aria-checked", String(each === picked));
    }
  }
}

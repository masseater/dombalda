import { actionOf } from "#/heroes/index.ts";
import { button, make, mark, write } from "#/paper/index.ts";
import type { HeroId, Slot } from "#/rules/index.ts";

export const SHOWN = ["attack", "a", "b", "ult"] as const satisfies readonly Slot[];

export class Skills {
  readonly root = make("div", "skills");
  readonly #name = make("b", "skill-name");
  readonly #note = make("p", "skill-note");
  readonly #chips = new Map<Slot, HTMLButtonElement>();
  #hero: HeroId = "ebi";

  constructor(pick: (slot: Slot) => void) {
    for (const slot of SHOWN)
      this.#chips.set(
        slot,
        button("chip", () => {
          pick(slot);
        }),
      );
    this.root.append(
      make("div", "chips", ...this.#chips.values()),
      make("div", "skill-text", this.#name, this.#note),
    );
  }

  serve(hero: HeroId): void {
    this.#hero = hero;
    for (const [slot, chip] of this.#chips) {
      const { glyph, name } = actionOf(hero, slot, 0);
      write(chip, glyph);
      chip.setAttribute("aria-label", name);
    }
  }

  light(slot: Slot): void {
    const { name, note } = actionOf(this.#hero, slot, 0);
    for (const [each, chip] of this.#chips) mark(chip, "lit", each === slot);
    write(this.#name, name);
    write(this.#note, note);
  }
}

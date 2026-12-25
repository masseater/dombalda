import { make } from "#/hud/index.ts";
import type { Bus } from "#/sound/index.ts";
import type { Grade } from "#/stage/index.ts";
import "./menus.css";

export type Taste = Record<Bus, number> & { grade: Grade };

const GRADES: Record<Grade, string> = { auto: "おまかせ", fine: "きれい", light: "かるい" };

function row(name: string, control: HTMLElement): HTMLElement {
  return make("label", "taste", make("span", "", name), control);
}

export class Dials {
  readonly root = make("details", "dials", make("summary", "", "音と画質"));

  constructor(taste: Taste, change: (taste: Taste) => void) {
    const kept = { ...taste };
    const slide = (bus: Bus) => {
      const input = make("input", "");
      input.type = "range";
      input.max = "1";
      input.step = "0.05";
      input.value = kept[bus].toString();
      input.addEventListener("input", () => {
        kept[bus] = input.valueAsNumber;
        change({ ...kept });
      });
      return input;
    };
    const grade = make("select", "");
    for (const [value, name] of Object.entries(GRADES)) grade.append(new Option(name, value));
    grade.value = kept.grade;
    grade.addEventListener("change", () => {
      kept.grade = grade.value as Grade;
      change({ ...kept });
    });
    this.root.append(
      row("音楽", slide("music")),
      row("効果音", slide("effects")),
      row("画質", grade),
    );
  }
}

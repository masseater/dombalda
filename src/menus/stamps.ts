import { hanko, make, wear } from "#/paper/index.ts";
import type { Faces } from "#/paper/index.ts";
import { AKA, HEROES, TEMPERS } from "#/rules/index.ts";
import type { HeroId, TemperId } from "#/rules/index.ts";
import { HEAT } from "./heat.ts";
import { first, sheet, vend } from "./sheet.ts";

type StampId = `${HeroId}-${TemperId}`;
export type Stamps = Partial<Record<StampId, number>>;

const TILT = [-14, 9, -4, 16, -9, 5, 12, -17];

export function stampFor(hero: HeroId, temper: TemperId): StampId {
  return `${hero}-${temper}`;
}

export function stampCard(stamps: Stamps, faces: Faces, fresh?: StampId): HTMLElement {
  const card = make("div", "stamps", make("span", ""));
  for (const hero of HEROES) {
    const face = make("img", "photo");
    face.alt = "";
    faces.show(face, hero, AKA);
    card.append(face);
  }
  TEMPERS.forEach((temper, row) => {
    card.append(make("span", "stamps-heat", HEAT[temper]));
    HEROES.forEach((hero, column) => {
      const id = stampFor(hero, temper);
      const box = make("span", "stamp-box" + (id === fresh ? " stamp-fresh" : ""));
      if (id in stamps) {
        const mark = hanko();
        wear(mark, "rotate", TILT[(row * 3 + column) % TILT.length]!.toString() + "deg");
        box.append(mark);
      }
      card.append(box);
    });
  });
  return card;
}

export class StampBook {
  readonly root: HTMLElement;

  constructor(stamps: Stamps, faces: Faces, close: () => void) {
    this.root = sheet(
      "book",
      make("h2", "", "スタンプ"),
      stampCard(stamps, faces),
      make("div", "rack foot", first(vend("vend-go", "閉じる", close, "back"))),
    );
  }
}

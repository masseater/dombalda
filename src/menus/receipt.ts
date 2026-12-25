import { kitOf } from "#/heroes/index.ts";
import { drawing, logo, make, minutes, yen } from "#/paper/index.ts";
import type { Faces } from "#/paper/index.ts";
import { AKA, SIDES } from "#/rules/index.ts";
import type { HeroState } from "#/rules/index.ts";
import { mineOf, RESULTS, resultOf } from "./bill.ts";
import type { Bill } from "./bill.ts";
import { HEAT } from "./heat.ts";
import { first, vend } from "./sheet.ts";

interface Clerk {
  again: () => void;
  change: () => void;
  photo: () => void;
  leave: () => void;
}

const COLUMNS: readonly (readonly [string, (hero: HeroState, bill: Bill) => number])[] = [
  ["倒", (hero) => hero.kills],
  ["敗", (hero) => hero.deaths],
  ["助", (hero) => hero.assists],
  ["傷", (hero, bill) => bill.tally[hero.id]?.dealt ?? 0],
  ["治", (hero, bill) => bill.tally[hero.id]?.healed ?? 0],
  ["染", (hero, bill) => bill.tally[hero.id]?.painted ?? 0],
  ["値段", (hero) => hero.price],
];
const WORST = 1;
const PRICE = COLUMNS.length - 1;

function tide(shares: readonly number[]): SVGSVGElement {
  const last = Math.max(1, shares.length - 1);
  const line = shares.map((share, at) => [(at / last) * 100, 24 - share * 24] as const);
  const edge = line.map(([x, y]) => x.toFixed(2) + " " + y.toFixed(2)).join("L");
  const svg = drawing(
    "0 0 100 24",
    "tide",
    '<path class="tide-shiro" d="M0 0H100V24H0Z"/><path class="tide-aka" d="M0 24L' +
      edge +
      'L100 24Z"/><path class="tide-half" d="M0 12H100"/>',
  );
  svg.setAttribute("preserveAspectRatio", "none");
  return svg;
}

function table(bill: Bill, faces: Faces): HTMLElement {
  const values = bill.heroes.map((hero) => COLUMNS.map(([, read]) => read(hero, bill)));
  const best = COLUMNS.map((_, column) => Math.max(...values.map((row) => row[column]!)));
  const body = make("tbody", "");
  for (const side of SIDES)
    bill.heroes.forEach((hero, at) => {
      if (hero.side !== side) return;
      const face = make("img", "photo");
      face.alt = "";
      faces.show(face, hero.hero, hero.side);
      const seat = bill.seats.find((each) => each.id === hero.id);
      const name = seat?.human && hero.id !== bill.you ? seat.name : "";
      const row = make(
        "tr",
        (side === AKA ? "row-aka" : "row-shiro") + (hero.id === bill.you ? " row-you" : ""),
        make("th", "", make("div", "who", face, make("span", "", name || kitOf(hero.hero).name))),
        ...values[at]!.map((value, column) => {
          const top = column !== WORST && value > 0 && value === best[column];
          return make(
            "td",
            top ? "top" : "",
            column === PRICE ? yen(value) : value.toLocaleString("ja-JP"),
          );
        }),
      );
      body.append(row);
    });
  return make(
    "table",
    "counts",
    make(
      "thead",
      "",
      make("tr", "", make("th", ""), ...COLUMNS.map(([name]) => make("th", "", name))),
    ),
    body,
  );
}

function dated(at: Date): string {
  const two = (value: number) => value.toString().padStart(2, "0");
  return (
    [at.getFullYear(), two(at.getMonth() + 1), two(at.getDate())].join("/") +
    " " +
    [two(at.getHours()), two(at.getMinutes())].join(":")
  );
}

export class Receipt {
  readonly root = make("div", "room dimmed");
  readonly paper: HTMLElement;

  constructor(bill: Bill, stamps: HTMLElement, faces: Faces, clerk: Clerk) {
    const mine = mineOf(bill);
    const result = resultOf(bill.flow.winner, mine.side);
    const aka = Math.round(bill.flow.share * 100);
    this.paper = make(
      "section",
      "receipt",
      make("p", "receipt-head", logo("printed"), make("time", "", dated(bill.at))),
      make(
        "div",
        "receipt-result receipt-" + result,
        make("h2", "", RESULTS[result]),
        make("span", "", HEAT[bill.temper]),
        make("span", "", minutes(bill.flow.clock)),
      ),
      make(
        "div",
        "receipt-tide",
        make("b", "", aka.toString()),
        tide(bill.shares),
        make("b", "", (100 - aka).toString()),
      ),
      table(bill, faces),
      stamps,
    );
    this.root.append(
      make(
        "div",
        "receipt-desk",
        make("div", "receipt-slot", this.paper),
        make(
          "div",
          "rack foot",
          first(vend("vend-go", "もう一杯", clerk.again, "ready")),
          vend("", "具を替える", clerk.change),
          vend("", "写真", clerk.photo),
          vend("vend-leave", "店を出る", clerk.leave, "back"),
        ),
      ),
    );
  }
}

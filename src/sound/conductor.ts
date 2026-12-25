import type { Done } from "#/rules/index.ts";
import type { GrooveId } from "./pantry.ts";

export interface Mood {
  share: number;
  heat: number;
  done: Done;
  aku: boolean;
  hurry: boolean;
}

const CYCLES = {
  even: ["even0", "push0", "even2", "push2", "even1"],
  push: ["push1", "push3", "push0", "push2"],
  pressed: ["pressed0", "pressed2", "pressed1"],
  brawl: ["brawl0", "brawl1"],
  lurk: ["lurk0"],
} as const satisfies Record<string, readonly GrooveId[]>;
export type Family = keyof typeof CYCLES;

const FLOORS: Record<Family, readonly [calm: readonly GrooveId[], wild: readonly GrooveId[]]> = {
  even: [["kitchen"], ["kitchenFull"]],
  push: [["galop"], ["galopFull"]],
  pressed: [["camp"], ["campFull"]],
  brawl: [["galopFull"], ["galopFull", "festival"]],
  lurk: [["camp"], ["campFull"]],
};

const LIDS: Record<Done, GrooveId | undefined> = {
  raw: undefined,
  warm: "warm",
  prime: "prime",
  over: "over",
};

const LEAN = { enter: 0.022, leave: 0.008 };
const BRAWL = { enter: 0.62, leave: 0.34 };
const WILD_FROM = { enter: 0.4, leave: 0.24 };
export const PHRASE = 8;
const HALF = 4;

function wished({ share, heat, aku, hurry }: Mood, now: Family): Family {
  if (heat > (now === "brawl" ? BRAWL.leave : BRAWL.enter)) return "brawl";
  if (aku) return "lurk";
  const lean = share - 0.5;
  if (lean > (now === "push" ? LEAN.leave : LEAN.enter)) return "push";
  if (lean < (now === "pressed" ? -LEAN.leave : -LEAN.enter)) return "pressed";
  if (!hurry) return "even";
  return now === "pressed" && lean < LEAN.leave ? "pressed" : "push";
}

export interface Bar {
  cell: GrooveId;
  bar: number;
  floor: readonly GrooveId[];
  lid: GrooveId | undefined;
}

export class Conductor {
  #family: Family = "even";
  #bar = PHRASE;
  #length = PHRASE;
  #cell: GrooveId = "even0";
  #wild = false;
  #forced: { cell: GrooveId; bars: number } | undefined;
  readonly #turns: Record<Family, number> = { even: 0, push: 0, pressed: 0, brawl: 0, lurk: 0 };

  get family(): Family {
    return this.#family;
  }

  restart(): void {
    this.#bar = PHRASE;
    this.#length = PHRASE;
  }

  force(cell: GrooveId, bars: number): void {
    this.#forced = { cell, bars };
  }

  #free(wish: Family): boolean {
    if (this.#bar >= this.#length) return true;
    if (wish === this.#family || this.#length !== PHRASE) return false;
    if (wish === "brawl") return this.#bar >= 2;
    return this.#bar % HALF === 0;
  }

  next(mood: Mood, stocked: (cell: GrooveId) => boolean): Bar {
    if (this.#forced) {
      this.#cell = this.#forced.cell;
      this.#length = this.#forced.bars;
      this.#bar = 0;
      this.#forced = undefined;
    } else {
      const wish = wished(mood, this.#family);
      if (this.#free(wish)) {
        const cycle = CYCLES[wish];
        const start = this.#turns[wish];
        const step = cycle.findIndex((_, skip) => stocked(cycle[(start + skip) % cycle.length]!));
        if (step >= 0) {
          this.#cell = cycle[(start + step) % cycle.length]!;
          this.#turns[wish] = start + step + 1;
          this.#family = wish;
        }
        this.#bar = 0;
        this.#length = PHRASE;
      }
    }
    const bar = this.#bar;
    this.#bar += 1;
    this.#wild = mood.hurry || mood.heat > (this.#wild ? WILD_FROM.leave : WILD_FROM.enter);
    const forced = this.#length !== PHRASE;
    const floor = FLOORS[this.#family][this.#wild ? 1 : 0];
    return { cell: this.#cell, bar, floor: forced ? [] : floor, lid: LIDS[mood.done] };
  }

  coming(mood: Mood): readonly GrooveId[] {
    const wish = wished(mood, this.#family);
    const cycle = CYCLES[wish];
    return [cycle[this.#turns[wish] % cycle.length]!, ...CYCLES.brawl.slice(0, 1)];
  }
}

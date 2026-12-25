import type { Scene } from "#/play/index.ts";
import type { Cue } from "#/rules/index.ts";
import type { Place } from "./maestro.ts";
import type { LineId } from "./pantry.ts";

interface Word {
  lines: readonly LineId[];
  late: number;
  worth?: number;
  patient?: number;
}

const WORTH = { ripe: 0, scum: 1, hashi: 2, closing: 3 } as const;

export const WORDS = {
  welcome: { lines: ["welcome"], late: 0.3 },
  fire: { lines: ["fire"], late: 0.4 },
  ripe: { lines: ["ripe", "ripeNow"], late: 0.9, worth: WORTH.ripe },
  scum: { lines: ["scum"], late: 0.8, worth: WORTH.scum },
  hashi: { lines: ["hashi"], late: 0.3, worth: WORTH.hashi },
  marked: { lines: ["marked"], late: 1.05, worth: WORTH.hashi },
  closing: { lines: ["closing"], late: 0.25, worth: WORTH.closing },
  bill: { lines: ["bill"], late: 1.2, patient: 4 },
  thanks: { lines: ["thanks"], late: 0.3 },
  again: { lines: ["again"], late: 0.3 },
} as const satisfies Record<string, Word>;
export type WordId = keyof typeof WORDS;

export const APART = 8;
export const FORGET = 30;

export interface Saying {
  line: LineId;
  at: number;
}

export function wordAt(from: Place, to: Place): WordId | undefined {
  if (from === to) return undefined;
  if (to === "gather") return from === "receipt" ? "again" : "welcome";
  if (to === "receipt") return "bill";
  return to === "front" && from === "receipt" ? "thanks" : undefined;
}

export function wordOf(cue: Cue, { you }: Scene): WordId | undefined {
  if (cue.kind === "phase" && cue.phase === "boil") return "fire";
  if (cue.kind === "phase" && cue.phase === "shime") return "closing";
  if (cue.kind === "aku" && cue.risen) return "scum";
  if (cue.kind === "hashi" && cue.stage === "seek") return cue.prey === you ? "marked" : "hashi";
  if (cue.kind === "done" && cue.done === "prime" && cue.to === you) return "ripe";
  return undefined;
}

export function quietFor(word: WordId, { flow, arena }: Scene): number {
  const { worth }: Word = WORDS[word];
  if (worth === undefined) return Infinity;
  const coming: readonly (readonly [worth: number, secs: number])[] = [
    [WORTH.scum, flow.akuIn || Infinity],
    [WORTH.hashi, flow.hashi === "away" ? flow.hashiIn || Infinity : Infinity],
    [WORTH.closing, flow.phase === "boil" ? arena.times.shime - flow.clock : Infinity],
  ];
  return Math.min(...coming.filter(([more]) => more > worth).map(([, secs]) => secs));
}

export class Clerk {
  readonly #secsOf: (line: LineId) => number | undefined;
  readonly #last = new Map<WordId, { until: number; turn: number }>();
  #free = 0;

  constructor(secsOf: (line: LineId) => number | undefined) {
    this.#secsOf = secsOf;
  }

  call(word: WordId, now: number, quiet = Infinity): Saying | undefined {
    const { lines, late, patient = 0 }: Word = WORDS[word];
    const last = this.#last.get(word);
    const turn = last ? last.turn + 1 : 0;
    const line = lines[turn % lines.length]!;
    const secs = this.#secsOf(line);
    const soon = now + late;
    const at = this.#free - soon < patient ? Math.max(soon, this.#free) : soon;
    if (secs === undefined || at < this.#free || (last && at < last.until + FORGET))
      return undefined;
    if (late + secs + APART > quiet) return undefined;
    this.#free = at + secs + APART;
    this.#last.set(word, { until: at + secs, turn });
    return { line, at };
  }
}

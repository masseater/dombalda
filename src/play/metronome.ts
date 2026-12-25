import { clamp } from "#/math.ts";
import { TICKS } from "#/rules/index.ts";

const STEP = 1000 / TICKS;
const HEARD = 90;
const PHASES = 256;
const SPARE = 4;
const LOW = 0.05;
const FAR = 50;
const AHEAD = STEP * 1.2;

class Recent {
  readonly #kept = new Float64Array(HEARD);
  readonly #sorted = new Float64Array(HEARD);
  #count = 0;

  add(value: number): void {
    this.#kept[this.#count % HEARD] = value;
    this.#count += 1;
  }

  at(share: number): number {
    const known = Math.min(HEARD, this.#count);
    const sorted = this.#sorted.subarray(0, known);
    sorted.set(this.#kept.subarray(0, known));
    sorted.sort();
    return sorted[Math.floor((known - 1) * share)] ?? 0;
  }
}

export class Metronome {
  readonly #sent = new Float64Array(PHASES);
  readonly #heard = new Recent();
  readonly #frames = new Recent();
  #phase = 0;
  #goal = 0;

  frame(lasted: number): void {
    this.#frames.add(lasted);
  }

  mark(seq: number, wait: number): void {
    this.#sent[seq % PHASES] = this.#phase + wait;
  }

  hear(seq: number, early: number): void {
    this.#heard.add(early + this.#sent[seq % PHASES]!);
    this.#goal = this.#heard.at(LOW) - this.#frames.at(1 - LOW) - SPARE;
  }

  next(): number {
    const off = this.#goal - this.#phase;
    const shift = off < -FAR ? -STEP : clamp(off * 0.15, -4, 4);
    this.#phase += shift;
    return STEP + shift;
  }

  hurry(early: number): boolean {
    if (this.#goal - this.#phase + early > AHEAD) return false;
    this.#phase -= early;
    return true;
  }
}

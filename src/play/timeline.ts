import { clamp, mix } from "#/math.ts";
import type { Frame, Sheet } from "#/net/index.ts";
import { TICKS } from "#/rules/index.ts";
import type { Cue } from "#/rules/index.ts";

const STEP = 1000 / TICKS;
const HEARD = 90;
const KEPT = 40;
const SPARE = 4;
const BEYOND = 3;
const LOST = 250;

export interface Moment {
  readonly from: Sheet;
  readonly to: Sheet;
  readonly share: number;
  readonly tick: number;
  readonly cues: Cue[];
}

export class Timeline {
  #sheets: Sheet[] = [];
  #cues: { at: number; cue: Cue }[] = [];
  readonly #offs = new Float64Array(HEARD);
  readonly #sorted = new Float64Array(HEARD);
  #count = 0;
  #ground = 0;
  #late = 0;
  #play = Number.NaN;
  #last = 0;
  #delay = 0;

  get delay(): number {
    return this.#delay;
  }

  push({ sheet, newest }: Frame, at: number): void {
    const last = this.#sheets.at(-1);
    if (newest) {
      const lost = last ? Math.min(3, sheet.tick - last.tick - 1) : 0;
      for (let missing = lost; missing >= 0; missing--) this.#note(at - sheet.at + missing * STEP);
      for (const cue of sheet.cues) this.#cues.push({ at: sheet.at - cue.ago * STEP, cue });
      this.#sheets.push(sheet);
    } else {
      const after = this.#sheets.findIndex((each) => each.tick > sheet.tick);
      if (after > 0) this.#sheets.splice(after, 0, sheet);
    }
    if (this.#sheets.length > KEPT) this.#sheets.shift();
  }

  #note(off: number): void {
    this.#offs[this.#count % HEARD] = off;
    this.#count += 1;
    const known = Math.min(HEARD, this.#count);
    const sorted = this.#sorted.subarray(0, known);
    sorted.set(this.#offs.subarray(0, known));
    sorted.sort();
    this.#ground = sorted[0]!;
    this.#late = sorted[Math.floor(known * 0.9)]! - this.#ground;
  }

  at(now: number): Moment | undefined {
    if (this.#sheets.length === 0) return undefined;
    const goal = now - this.#ground - (STEP + this.#late + SPARE);
    const spent = now - this.#last;
    this.#last = now;
    const off = goal - this.#play - spent;
    if (Math.abs(off) < LOST)
      this.#play += spent + clamp(off * Math.min(1, spent * 0.006), -spent * 0.3, spent * 0.3);
    else this.#play = goal;
    this.#delay = now - this.#ground - this.#play;
    return this.#moment(this.#play);
  }

  #moment(play: number): Moment {
    const sheets = this.#sheets;
    let at = sheets.length - 1;
    while (at > 0 && sheets[at]!.at > play) at--;
    const beyond = at === sheets.length - 1 && at > 0;
    const from = sheets[beyond ? at - 1 : at]!;
    const to = sheets[beyond ? at : Math.min(at + 1, sheets.length - 1)]!;
    const span = to.at - from.at;
    const most = beyond && span < STEP * 3 ? 1 + (BEYOND * STEP) / span : 1;
    const share = span > 0 ? clamp((play - from.at) / span, 0, most) : 0;
    const cues: Cue[] = [];
    while (this.#cues[0] && this.#cues[0].at <= play + 0.01) cues.push(this.#cues.shift()!.cue);
    return { from, to, share, tick: Math.max(0, mix(from.tick, to.tick, share)), cues };
  }
}

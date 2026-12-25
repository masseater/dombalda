import { ahead, joined, presses, repeated } from "#/net/index.ts";
import { idle, TICKS } from "#/rules/index.ts";
import type { Intent } from "#/rules/index.ts";

const STEP = 1000 / TICKS;
const SLOTS = 64;
const DEEP = 8;
const KEPT = 2;
const LASTS = 6;
const RECENT = 8;

export interface Settled {
  seq: number;
  early: number;
}

export class Tray {
  readonly #slots: (Intent | undefined)[] = Array.from({ length: SLOTS });
  readonly #came = new Float64Array(SLOTS);
  #open = false;
  #seq = 0;
  #newest = 0;
  #missed = 0;
  #last = idle();
  #late: Intent | undefined;
  #settled: Settled | undefined;

  get open(): boolean {
    return this.#open;
  }

  get seq(): number {
    return this.#seq;
  }

  get missed(): number {
    return this.#missed;
  }

  close(): void {
    this.#open = false;
    this.#late = undefined;
    this.#settled = undefined;
    this.#missed = 0;
    this.#last = { ...idle(this.#seq), aim: this.#last.aim };
    this.#slots.fill(undefined);
  }

  #settle(seq: number, early: number): void {
    if (!this.#settled || early < this.#settled.early) this.#settled = { seq, early };
  }

  settled(): Settled | undefined {
    const settled = this.#settled;
    this.#settled = undefined;
    return settled;
  }

  put(intents: readonly Intent[], now: number, due: number): void {
    const first = intents[0];
    if (!first) return;
    if (!this.#open || ahead(first.seq, this.#seq) > SLOTS - intents.length) {
      this.close();
      this.#open = true;
      this.#seq = (first.seq + Math.max(0, intents.length - KEPT) - 1) & 0xffff;
      this.#newest = this.#seq;
    }
    let late: Intent | undefined;
    for (const intent of intents) {
      const gap = ahead(intent.seq, this.#seq);
      const slot = intent.seq % SLOTS;
      if (gap <= -SLOTS || this.#slots[slot]?.seq === intent.seq) continue;
      this.#slots[slot] = intent;
      this.#came[slot] = now;
      if (gap > 0) {
        if (ahead(intent.seq, this.#newest) > 0) this.#newest = intent.seq;
      } else if (gap > -Math.min(this.#missed, RECENT)) {
        late = intent;
        this.#owe(intent);
      }
    }
    if (late) this.#settle(late.seq, due + (ahead(late.seq, this.#seq) - 1) * STEP - now);
  }

  #owe(intent: Intent): void {
    if (presses(intent)) this.#late = this.#late ? joined(this.#late, intent) : intent;
  }

  take(due: number): Intent {
    if (ahead(this.#newest, this.#seq) > DEEP)
      while (ahead(this.#newest, this.#seq) > KEPT) {
        this.#seq = (this.#seq + 1) & 0xffff;
        const passed = this.#slots[this.#seq % SLOTS];
        if (passed?.seq === this.#seq) this.#owe(passed);
      }
    this.#seq = (this.#seq + 1) & 0xffff;
    const slot = this.#seq % SLOTS;
    const found = this.#slots[slot];
    if (found?.seq !== this.#seq) {
      this.#missed += 1;
      return this.#missed > LASTS
        ? { ...idle(this.#seq), aim: this.#last.aim }
        : repeated(this.#last, this.#seq);
    }
    this.#missed = 0;
    this.#settle(this.#seq, due - this.#came[slot]!);
    this.#last = this.#late ? joined(this.#late, found) : found;
    this.#late = undefined;
    return this.#last;
  }
}

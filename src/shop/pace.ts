const SLOW = 1000 / 48;
const QUICK = 1000 / 57;
const WINDOW = 45;
const LEAST = 0.6;

export class Pace {
  readonly #most: number;
  #ratio: number;
  #last = 0;
  #sum = 0;
  #count = 0;
  #calm = 0;

  constructor(most: number) {
    this.#most = most;
    this.#ratio = most;
  }

  get ratio(): number {
    return this.#ratio;
  }

  beat(now: number): boolean {
    const gap = now - this.#last;
    this.#last = now;
    if (gap > 250) return false;
    this.#sum += gap;
    this.#count += 1;
    if (this.#count < WINDOW) return false;
    const mean = this.#sum / this.#count;
    this.#sum = 0;
    this.#count = 0;
    if (mean > SLOW && this.#ratio > LEAST) {
      this.#calm = -20;
      this.#ratio = Math.max(LEAST, this.#ratio * Math.max(0.7, Math.sqrt(SLOW / mean)));
      return true;
    }
    this.#calm = mean < QUICK ? this.#calm + 1 : 0;
    if (this.#calm < 8 || this.#ratio >= this.#most) return false;
    this.#calm = 0;
    this.#ratio = Math.min(this.#most, this.#ratio * 1.12);
    return true;
  }
}

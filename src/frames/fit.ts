const STEPS = [1, 0.85, 0.7, 0.6, 0.5] as const;
const LEAST = STEPS.at(-1)!;
const WINDOW = { ms: 700, frames: 8 };
const REST = 8;
const SMOOTH = 1000 / 60;
const SLOW = 17.3;
const BUSY = 0.8;
const WORTH = 0.5;
const REACH = 1.5;
const ROUNDING = 1.01;

interface Pace {
  gap: number;
  busy: number;
}
type Course<T> = Generator<undefined, T, Pace>;

const empty = () => ({ frames: 0, gap: 0, work: 0, worst: { gap: 0, work: 0 } });
const both = (a: Pace, b: Pace): Pace => ({
  gap: (a.gap + b.gap) / 2,
  busy: (a.busy + b.busy) / 2,
});
const slow = ({ gap }: Pace): boolean => gap > SLOW;
const heavy = (pace: Pace): boolean => slow(pace) && pace.busy < BUSY;

function helped(from: Pace, to: Pace, ratio: number): boolean {
  const goal = Math.max(SMOOTH, from.gap * ratio);
  return !slow(to) || (from.gap - to.gap) / (from.gap - goal) > WORTH;
}

export class Fit {
  readonly #saved: number;
  #at = 1;
  #most: number;
  #proven = false;
  #full = 0;
  #wait = REST;
  #sum = empty();
  readonly #course = this.#steer();

  constructor(saved: number) {
    this.#saved = saved;
    this.#most = saved > 0 ? saved * REACH : Infinity;
    this.#course.next();
  }

  get kept(): number {
    const most = this.#proven ? this.#most : this.#saved;
    return Number.isFinite(most) ? Math.round(most) : 0;
  }

  scale(full: number): number {
    this.#full = full;
    return (this.#at = STEPS.find((step) => full * step * step <= this.#most * ROUNDING) ?? LEAST);
  }

  feed(gap: number, work: number): boolean {
    if (gap <= 0 || this.#wait-- > 0) return false;
    this.#wait = 0;
    const sum = this.#sum;
    sum.frames++;
    sum.gap += gap;
    sum.work += work;
    if (gap > sum.worst.gap) sum.worst = { gap, work };
    const [ms, frames] = [sum.gap - sum.worst.gap, sum.frames - 1];
    if (ms < WINDOW.ms || frames < WINDOW.frames) return false;
    this.#sum = empty();
    const most = this.#most;
    this.#course.next({ gap: ms / frames, busy: (sum.work - sum.worst.work) / ms });
    return this.#most !== most;
  }

  #set(most: number): void {
    this.#most = most;
    this.#wait = REST;
    this.#sum = empty();
  }

  *#steer(): Course<void> {
    for (;;) {
      const was = yield* this.#lag();
      const [most, at, full] = [this.#most, this.#at, this.#full];
      const want = at * Math.sqrt(SMOOTH / was.gap);
      const next = STEPS.find((step) => step < at && step <= want) ?? LEAST;
      const less = full * next * next;
      const ratio = (next / at) ** 2;
      this.#set(less);
      let now = yield;
      if (!helped(was, now, ratio)) now = both(now, yield);
      if (helped(was, now, ratio)) continue;
      this.#set(most);
      if (!helped(both(yield, yield), now, ratio)) return;
      this.#set(less);
    }
  }

  *#lag(): Course<Pace> {
    for (;;) {
      const one = yield;
      this.#proven = true;
      if (!heavy(one) || this.#at === LEAST) continue;
      const two = yield;
      if (heavy(two)) return both(one, two);
    }
  }
}

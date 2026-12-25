import type { Box } from "./shore.ts";

const TOGETHER = 0.2;
const LASTS = 0.62;
const LASTS_BIG = 0.8;
const MOST = 40;
const LANES = Array.from({ length: 49 }, (_, at) => (at % 2 === 0 ? -1 : 1) * Math.ceil(at / 2));

export interface Blow {
  mood: "mine" | "hurt" | "heal";
  to: number;
  amount: number;
  big: boolean;
  x: number;
  z: number;
}

export interface Tag extends Blow {
  born: number;
  struck: number;
  lane: number | undefined;
}

export class Tally {
  #tags: Tag[] = [];

  add(blow: Blow, clock: number): void {
    const last = this.#tags.findLast(({ to, mood }) => to === blow.to && mood === blow.mood);
    if (last && clock - last.born < TOGETHER) {
      last.amount += blow.amount;
      last.big ||= blow.big;
      last.struck = clock;
      return;
    }
    this.#tags.push({ ...blow, born: clock, struck: clock, lane: undefined });
    if (this.#tags.length > MOST) this.#tags.shift();
  }

  at(clock: number): readonly Tag[] {
    this.#tags = this.#tags.filter(({ born, big }) => clock - born < (big ? LASTS_BIG : LASTS));
    return this.#tags;
  }
}

function meets(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

export function aside(box: Box, by: number): Box {
  return { ...box, left: box.left + by, right: box.right + by };
}

export function laneFor(box: Box, step: number, taken: readonly Box[]): number {
  return LANES.find((lane) => !taken.some((other) => meets(aside(box, lane * step), other))) ?? 0;
}

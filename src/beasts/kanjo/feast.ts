import { score, track } from "#/cast/index.ts";

const SWELLS = score("0:0 0.07:1:out 0.2:0.35 0.28:-0.12 0.4:0");
const LIGHTS = score("0:0 0.05:1:out 0.35:0.8 1.3:0");
const SNAP = score("0:0 0.07:1:out 0.12:1 0.17:0:in");
const EACH = 0.085;
const LASTS = 2.6;

interface Meal {
  age: number;
  much: number;
  wait: number;
}

export class Feast {
  #meals: Meal[] = [];

  take(much: number, wait: number): void {
    this.#meals = [...this.#meals.slice(-3), { age: 0, much, wait }];
  }

  clear(): void {
    this.#meals = [];
  }

  step(secs: number): void {
    for (const meal of this.#meals) meal.age += secs;
    this.#meals = this.#meals.filter(({ age }) => age < LASTS);
  }

  get snap(): number {
    return this.#sum(({ age, wait }) => (wait > 0 ? track(age, SNAP) : 0));
  }

  swell(car: number): number {
    return this.#sum(({ age, much, wait }) => much * track(age - wait - car * EACH, SWELLS));
  }

  glow(car: number): number {
    return this.#sum(({ age, much, wait }) => much * track(age - wait - car * EACH, LIGHTS));
  }

  #sum(of: (meal: Meal) => number): number {
    return this.#meals.reduce((sum, meal) => sum + of(meal), 0);
  }
}

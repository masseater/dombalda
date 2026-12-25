import { actionOf } from "#/heroes/index.ts";
import { clamp } from "#/math.ts";
import type { Stance } from "./stance.ts";

export interface Beat {
  windup: number;
  hold: number;
  recover: number;
}

const NONE: Beat = { windup: 0, hold: 0, recover: 0 };

export function beatOf({ hero, act, step, since }: Stance): Beat {
  if (act === "none") return NONE;
  const { windup, hold = 0, recover } = actionOf(hero, act, step);
  return {
    windup: clamp(since / windup, 0, 1),
    hold: hold > 0 ? clamp((since - windup) / hold, 0, 1) : since >= windup ? 1 : 0,
    recover: clamp((since - windup - hold) / recover, 0, 1),
  };
}

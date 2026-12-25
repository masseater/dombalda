import { clamp, ease } from "#/math.ts";
import { actionOf } from "#/heroes/index.ts";
import { TICKS } from "#/rules/index.ts";
import type { Act, HeroState, Slot } from "#/rules/index.ts";

const SNAP = 0.14;

export interface Beat {
  slot: Act;
  step: number;
  phase: "rest" | "wind" | "hit" | "back";
  share: number;
  secs: number;
}

const CALM: Beat = { slot: "none", step: 0, phase: "rest", share: 0, secs: 0 };

export function beatOf(hero: HeroState): Beat {
  if (hero.act === "none") return CALM;
  const move = actionOf(hero.hero, hero.act, hero.step);
  const since = hero.since / TICKS;
  const past = since - move.windup;
  const hold = Math.max(SNAP, move.hold ?? 0);
  const at = { slot: hero.act, step: hero.step, secs: Math.max(0, past) };
  if (past < 0) return { ...at, phase: "wind", share: since / move.windup };
  if (past < hold) return { ...at, phase: "hit", share: past / hold };
  return { ...at, phase: "back", share: clamp((past - hold) / Math.max(0.1, move.recover), 0, 1) };
}

export type Pose<J extends string> = Readonly<Partial<Record<J, number>>>;

export interface Stroke<J extends string> {
  wind?: Pose<J>;
  hit: Pose<J> | ((secs: number, share: number) => Pose<J>);
}

export type Strokes<J extends string> = Readonly<Partial<Record<Slot, readonly Stroke<J>[]>>>;

export function struck(
  rest: Pose<string>,
  strokes: Strokes<string>,
  beat: Beat,
): Record<string, number> {
  const goal: Record<string, number> = {};
  const add = (pose: Pose<string> | undefined, share: number) => {
    for (const [joint, value] of Object.entries(pose ?? {}))
      goal[joint] = (goal[joint] ?? 0) + (value ?? 0) * share;
  };
  add(rest, 1);
  const list = beat.slot === "none" ? undefined : strokes[beat.slot];
  const stroke = list?.[beat.step % list.length];
  if (!stroke) return goal;
  const hit = typeof stroke.hit === "function" ? stroke.hit(beat.secs, beat.share) : stroke.hit;
  if (beat.phase === "wind") add(stroke.wind, 1 - (1 - beat.share) ** 2.4);
  else if (beat.phase === "hit") add(hit, beat.secs < 0.05 ? 1.14 : 1);
  else {
    add(hit, 1 - ease(beat.share * 1.2));
    add(stroke.wind, -0.14 * Math.sin(beat.share * Math.PI));
  }
  return goal;
}

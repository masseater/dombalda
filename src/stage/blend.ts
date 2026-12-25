import { clamp, mix, mixTurn } from "#/math.ts";
import { TICK } from "#/rules/index.ts";
import type { HeroState } from "#/rules/index.ts";

const BEYOND = 3;

export interface Seen extends HeroState {
  vx: number;
  vz: number;
  whole: number;
}

export type Led = Omit<Seen, "whole">;

export function blended(was: HeroState, now: HeroState, share: number, span = 1): Seen {
  const s = clamp(share, 0, 1);
  const far = clamp(share, 0, BEYOND);
  const jumped = Math.abs(now.x - was.x) + Math.abs(now.z - was.z) > 40;
  const from = jumped ? now : was;
  const same = was.act === now.act && was.step === now.step && now.since >= was.since;
  return {
    ...now,
    x: mix(from.x, now.x, far),
    z: mix(from.z, now.z, far),
    lift: mix(from.lift, now.lift, s),
    face: mixTurn(from.face, now.face, s),
    mass: mix(was.mass, now.mass, s),
    since: (same ? mix(was.since, now.since, s) : now.since - 1 + s) * TICK,
    vx: (now.x - from.x) / (TICK * span),
    vz: (now.z - from.z) / (TICK * span),
    whole: 1,
  };
}

export function led(me: Led): Seen {
  return { ...me, since: me.since * TICK, whole: 1 };
}

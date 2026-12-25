import type { HeroState, ShotState, Slot, ZoneState } from "#/rules/index.ts";
import type { Bit, Fling } from "./bits.ts";
import type { Play, Prop } from "./prop.ts";
import type { Recipe } from "./sculpts.ts";

export type Show = (play: Play) => void;

export interface Effect {
  secs: number;
  start?: Show;
  draw?: Show;
}

export interface Workshop {
  prop: (most: number, rate: number, recipes: readonly Recipe[]) => Prop;
  fling: (bit: Bit, count: number, spec: Fling) => void;
  splash: (play: Play, size: number, drops: number) => void;
  jolt: (x: number, z: number, power: number) => void;
}

export interface Lying {
  rise?: Effect;
  lie?: Show;
  burst?: Effect;
}

export interface Repertoire {
  struck?: Partial<Record<Slot, readonly Effect[]>>;
  worn?: Partial<Record<Slot, Show>>;
  zones?: Partial<Record<ZoneState["zone"], Lying>>;
  shots?: Partial<Record<ShotState["shot"], (play: Play, thrower: HeroState | undefined) => void>>;
}

export function pulsed(play: Play, secs: number): boolean {
  return Math.floor(play.age / secs) !== Math.floor((play.age - play.step) / secs);
}

export function shifted(play: Play, ahead: number, aside = 0): Play {
  const cos = Math.cos(play.face);
  const sin = Math.sin(play.face);
  return {
    ...play,
    x: play.x + cos * ahead - sin * aside,
    z: play.z + sin * ahead + cos * aside,
  };
}

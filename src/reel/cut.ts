import { AKA } from "#/rules/index.ts";
import type { HeroId, Side } from "#/rules/index.ts";
import type { Match } from "./broadcast.ts";
import type { Caption } from "./captions.ts";
import type { Track } from "./eye-track.ts";
import type { Glow } from "./lamp.ts";
import type { Gear, Landing } from "./pace.ts";
import type { Drama } from "./rehearsal.ts";

export interface Cut {
  name: string;
  from: number;
  to: number;
  land: Landing;
  match?: Match;
  drama?: Drama;
  track?: Track;
  gears?: readonly Gear[];
  lamp?: readonly Glow[];
  captions?: readonly Caption[];
  hud?: "whole" | "tags";
  phones?: readonly number[];
}

export interface Moment {
  match: Match;
  tick: number;
  x: number;
  z: number;
}

export function moment(
  seed: number,
  cast: string,
  tick: number,
  [x, z]: readonly [number, number],
  you = 0,
): Moment {
  const heroes = cast.split(",") as HeroId[];
  return { match: { seed, heroes: [heroes.slice(0, 3), heroes.slice(3)], you }, tick, x, z };
}

export const EAST = Math.PI / 2;

export function wayOf(side: Side): 1 | -1 {
  return side === AKA ? 1 : -1;
}

export function faceOf(side: Side): number {
  return side === AKA ? 0 : Math.PI;
}

export function swung(side: Side, turn: number): number {
  return turn + faceOf(side);
}

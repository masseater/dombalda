import { fitted, moveOf } from "#/rules/index.ts";
import type { Deed, HeroId, Kit, Move } from "#/rules/index.ts";
import { FUTO } from "./futo.ts";
import { KAITAI } from "./kaitai.ts";
import { KANJO } from "./kanjo.ts";
import { LEAP } from "./leap.ts";

const KITS: Record<HeroId, Kit> = { futo: FUTO, kanjo: KANJO, kaitai: KAITAI };

export function kitOf(hero: HeroId): Kit {
  return KITS[hero];
}

export function actionOf(hero: HeroId, deed: Deed, step: number, size?: number): Move {
  const move = moveOf(KITS[hero], LEAP, deed, step);
  return size === undefined ? move : fitted(move, deed, size);
}

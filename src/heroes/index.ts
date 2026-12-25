import { moveOf } from "#/rules/index.ts";
import type { HeroId, Kit, Move, Slot } from "#/rules/index.ts";
import { FUTO } from "./futo.ts";
import { KAITAI } from "./kaitai.ts";
import { KANJO } from "./kanjo.ts";
import { LEAP } from "./leap.ts";

const KITS: Record<HeroId, Kit> = { futo: FUTO, kanjo: KANJO, kaitai: KAITAI };

export function kitOf(hero: HeroId): Kit {
  return KITS[hero];
}

export function actionOf(hero: HeroId, slot: Slot, step: number): Move {
  return moveOf(KITS[hero], LEAP, slot, step);
}

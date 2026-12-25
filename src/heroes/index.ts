import { HERO_BODY } from "#/rules/index.ts";
import type { HeroId, Kit, Move, Slot } from "#/rules/index.ts";
import { moveOf } from "#/rules/index.ts";
import { EBI } from "./ebi/index.ts";
import { NEGI } from "./negi/index.ts";

export { spiceOf } from "./spices.ts";

const KITS: Record<HeroId, Kit> = { ebi: EBI, negi: NEGI };

export const DIVE: Move = {
  name: "もぐる",
  glyph: "潜",
  note: "だしに沈んで滑る。沈んでいる間は箸にも攻撃にも当たらない",
  cool: 9,
  windup: 0,
  recover: 0.1,
  pace: 1,
  aim: "move",
  reach: HERO_BODY.diveFar,
  uses: ["escape"],
  release: (verbs, by) => {
    verbs.vanish(by, 0.5);
    verbs.rush(by, by.face, HERO_BODY.diveFar, 0.44);
  },
};

export function kitOf(hero: HeroId): Kit {
  return KITS[hero];
}

export function actionOf(hero: HeroId, slot: Slot, step: number): Move {
  return moveOf(KITS[hero], DIVE, slot, step);
}

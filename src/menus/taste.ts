import type { Hand } from "#/controls/index.ts";
import type { Sight } from "#/paper/index.ts";
import type { HeroId, Side, TemperId } from "#/rules/index.ts";
import type { Bus } from "#/sound/index.ts";
import type { Grade } from "#/stage/index.ts";

export type Taste = Record<Bus, number> & {
  grade: Grade;
  sway: boolean;
  dish: number;
  hand: Hand;
  auto: boolean;
  sight: Sight;
};

export interface Usual {
  hero: HeroId;
  temper: TemperId;
  side: Side;
}

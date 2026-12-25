import { AIR } from "./air.ts";
import { ARTS } from "./arts.ts";
import { BLOWS } from "./blows.ts";
import type { Dish } from "./brew.ts";
import { GAIT } from "./gait.ts";
import { MEALS } from "./meals.ts";
import { POSTS } from "./posts.ts";
import { RAILS } from "./rails.ts";
import { BOARD, SIGNALS } from "./signals.ts";
import { TOWN } from "./town.ts";
import { VOICES } from "./voices.ts";

export { brewed } from "./brew.ts";

export const MENUS: Readonly<Record<string, Readonly<Record<string, Dish>>>> = {
  board: BOARD,
  foley: {
    ...BLOWS,
    ...GAIT,
    ...VOICES,
    ...ARTS,
    ...MEALS,
    ...TOWN,
    ...POSTS,
    ...RAILS,
    ...SIGNALS,
  },
  air: AIR,
};

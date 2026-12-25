import type { Dish } from "./brew.ts";
import { band, cut, dish, louder } from "./parts.ts";

export const COUNTER: Record<string, Dish> = {
  press: louder(
    dish(
      cut("ceramic", 0.02, 0.09, { pitch: -5, out: 0.05 }),
      band(0.1, [{ by: "tick", force: 0.7 }], { db: -6, out: 0.05 }),
    ),
    -3,
  ),
  pick: louder(dish(cut("saucer", 0.01, 0.2, { pitch: 2, out: 0.12 })), -3),
  ready: dish(
    band(
      1.8,
      [
        { by: "counterBell", force: 1 },
        { by: "clap", force: 0.7 },
      ],
      { out: 1.1 },
    ),
  ),
  back: louder(dish(cut("bamboo", 0.11, 0.24, { pitch: 4, out: 0.14 })), -4),
  deny: louder(
    dish(
      cut("drawer", 0.335, 0.12, { pitch: -2, out: 0.06 }),
      cut("drawer", 0.335, 0.14, { pitch: -4, late: 0.11, out: 0.08 }),
    ),
    -2,
  ),
  join: louder(dish(band(1.3, [{ by: "doorBell", force: 1 }], { out: 0.7 })), -1),
  count: louder(dish(band(0.4, [{ by: "clapper", shift: -2, force: 0.8 }], { out: 0.2 })), -2),
  print: louder(dish(cut("printer", 0.31, 1.1, { into: 0.01, out: 0.12, over: 200 })), -4),
  stamp: dish(
    cut("stamp", 0.49, 0.22, { out: 0.12 }),
    cut("thump", 0.215, 0.2, { pitch: 6, db: -3, out: 0.12 }),
  ),
};

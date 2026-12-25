import type { Cut, Dish } from "./brew.ts";
import { bell, blast, boom, cut, dish, hit, mass, scraps, struck } from "./parts.ts";

const slack = [0, 0.19, 0.35, 0.49, 0.61, 0.72, 0.82, 0.91];

const wagon = (turn: 0 | 1 | 2, ...load: readonly Cut[]): Dish =>
  struck(
    1,
    boom(-9 - turn, 1.2),
    mass(turn, -10),
    hit("container", [1.92, 5.98, 4.7][turn]!, 0.8, { pitch: -7, db: -1, out: 0.5, grit: 1 }),
    ...load,
  );

export const RAILS: Record<string, Dish> = {
  toll0: dish(-5, ...bell(0, 0.6)),
  toll1: dish(-5, ...bell(-3, 0.6)),
  axle0: dish(-3, hit("clacks", 11.464, 0.17, { pitch: -3, out: 0.09, over: 90 }), mass(0, -5, -6)),
  axle1: dish(-2, hit("clacks", 5.25, 0.2, { pitch: -5, out: 0.12, over: 90 }), mass(1, -8, -4)),
  trainCome: dish(
    0,
    cut("dieselHorn", 0.27, 1, { pitch: -5, into: 0.01, out: 0.3 }),
    cut("dieselHorn", 0.27, 1.5, { pitch: -5, bend: -1, late: 1.15, into: 0.01, out: 0.6 }),
    cut("rumble", 0.4, 2.6, { pitch: -4, db: -6, into: 1.4, out: 0.8, under: 900 }),
  ),
  trainBrake: dish(
    -1,
    cut("screech", 4.4, 2.6, { pitch: -7, bend: -3, into: 0.5, out: 0.5, over: 700 }),
    cut("squeal", 1.35, 2.6, { pitch: -10, bend: -4, db: -4, into: 0.7, out: 0.6, over: 500 }),
    cut("wheels", 5.6, 2.6, { pitch: -7, bend: -8, db: -5, into: 0.3, out: 0.7 }),
  ),
  trainHalt: dish(
    -1,
    ...slack.map((late, turn) =>
      hit("coupling", turn % 2 ? 2.39 : 1.88, 0.4, {
        pitch: -5 - turn * 0.4,
        db: -turn * 0.9,
        late: late * 0.8,
        out: 0.25,
      }),
    ),
    cut("airBrake", 0.02, 2.2, { pitch: -4, db: -3, late: 0.55, into: 0.01, out: 1.6, over: 250 }),
    cut("creaks", 4.12, 0.9, { pitch: -9, bend: -3, db: -6, late: 0.1, into: 0.1, out: 0.5 }),
  ),
  trainLeave: dish(
    0,
    cut("dieselHorn", 0.27, 0.7, { pitch: -5, into: 0.01, out: 0.25 }),
    ...slack.map((late, turn) =>
      hit("coupling", turn % 2 ? 1.88 : 2.39, 0.4, {
        pitch: -6 + turn * 0.3,
        db: -5 + turn * 0.4,
        late: 0.5 + late,
        out: 0.25,
      }),
    ),
    cut("dieselHill", 5.4, 3, { pitch: -8, bend: 4, db: -3, late: 0.4, into: 0.7, out: 1.2 }),
  ),
  derail: struck(
    4,
    boom(-10, 1.4),
    blast(-9, 2, -1, 0, 1800),
    cut("screech", 4.4, 1.7, { pitch: -5, bend: -9, db: -2, into: 0.004, out: 0.9, over: 500 }),
    hit("wreckage", 0.1, 3, { pitch: -6, db: 0, late: 0.12, out: 1.8 }),
    cut("bending", 0.35, 1.6, { pitch: -9, bend: -3, db: -3, late: 0.1, into: 0.02, out: 0.8 }),
    mass(1, -13, 0, 0.25),
  ),
  wagon0: wagon(0, scraps(3, 1.2, -6, -4, 0.04)),
  wagon1: wagon(1, hit("debris", 0.1, 1.5, { pitch: -4, db: -3, late: 0.04, out: 1 })),
  wagon2: wagon(2, scraps(6, 1.2, -8, -3, 0.03)),
};

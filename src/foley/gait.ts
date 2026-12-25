import type { Dish } from "./brew.ts";
import { blast, boom, cut, dish, hit, mass, struck } from "./parts.ts";

const knock = (turn: 0 | 1 | 2, pitch = -10) =>
  hit("sledge", [1, 3.07, 5.06][turn]!, 0.2, { pitch, db: -4, out: 0.14, under: 2400, grit: 1 });

const step = (turn: 0 | 1 | 2, ...layers: Dish["layers"]): Dish =>
  dish(0, mass(turn, -5), knock(turn), ...layers);

export const GAIT: Record<string, Dish> = {
  futoStep0: step(
    0,
    hit("container", 1.92, 0.4, { pitch: -4, db: -8, out: 0.25 }),
    cut("airBrake", 0.03, 0.3, { pitch: -3, db: -15, late: 0.05, into: 0.03, out: 0.2, over: 900 }),
  ),
  futoStep1: step(
    1,
    hit("container", 2.61, 0.4, { pitch: -5, db: -8, out: 0.25 }),
    cut("airBrake", 0.1, 0.3, { pitch: -5, db: -16, late: 0.04, into: 0.03, out: 0.2, over: 900 }),
  ),
  futoStep2: step(2, hit("container", 0.52, 0.4, { pitch: -3, db: -8, out: 0.25 })),
  kaitaiStep0: step(
    1,
    hit("tracks", 8.958, 0.42, { pitch: -4, db: -4, out: 0.2 }),
    hit("bucket", 2.5, 0.3, { pitch: -6, db: -10, out: 0.2, over: 300 }),
  ),
  kaitaiStep1: step(
    2,
    hit("tracks", 7.904, 0.42, { pitch: -5, db: -4, out: 0.2 }),
    hit("ripper", 1.81, 0.3, { pitch: -5, db: -11, out: 0.2, over: 300 }),
  ),
  kaitaiStep2: step(0, hit("tracks", 2.874, 0.42, { pitch: -3, db: -4, out: 0.2 })),
  joint0: dish(
    -2,
    hit("clacks", 11.464, 0.4, { pitch: -3, out: 0.16, over: 70 }),
    mass(0, -7, -5),
    mass(0, -7, -7, 0.183),
  ),
  joint1: dish(
    -2,
    hit("clacks", 13.33, 0.4, { pitch: -5, out: 0.16, over: 70 }),
    mass(1, -10, -5),
    mass(1, -10, -7, 0.205),
  ),
  kanjoStep0: dish(
    0,
    mass(1, -5),
    knock(0, -9),
    hit("coupling", 1.88, 0.5, { pitch: -5, db: -4, out: 0.3 }),
    hit("clacks", 5.25, 0.25, { pitch: -4, db: -6, out: 0.15 }),
  ),
  kanjoStep1: dish(
    0,
    mass(2, -6),
    knock(1, -11),
    hit("coupling", 2.39, 0.5, { pitch: -4, db: -4, out: 0.3 }),
    hit("clacks", 6.484, 0.25, { pitch: -5, db: -6, out: 0.15 }),
  ),
  quake0: dish(0, boom(-12, 1.3), mass(0, -13), blast(-9, 1.1, -3, 0, 500)),
  quake1: dish(0, boom(-14, 1.4), mass(1, -14), blast(-10, 1.2, -3, 0, 450)),
  land: struck(
    2,
    mass(2, -10),
    boom(-9, 1.2, -1),
    hit("smashed", 0.03, 0.7, { pitch: -5, db: -5, out: 0.4 }),
    hit("bricks", 0.48, 0.7, { pitch: -4, db: -9, late: 0.06, out: 0.45 }),
  ),
};

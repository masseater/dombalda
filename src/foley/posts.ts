import type { Dish } from "./brew.ts";
import { blast, boom, cut, dish, hit, mass, scraps, struck } from "./parts.ts";

export const POSTS: Record<string, Dish> = {
  girder0: struck(
    0,
    hit("pipe", 0.02, 0.8, { pitch: -5, out: 0.5 }),
    hit("chainPlate", 0.38, 0.9, { pitch: -6, db: -4, out: 0.5 }),
    mass(0, -8, -2),
  ),
  girder1: struck(
    0,
    hit("clang", 0.02, 0.8, { pitch: -4, out: 0.5 }),
    hit("anvil", 0.02, 0.6, { pitch: -9, db: -4, out: 0.4 }),
    scraps(5, 0.8, -4, -7, 0.03),
  ),
  zap0: dish(
    -2,
    hit("discharge", 0.8, 0.4, { pitch: -5, out: 0.25 }),
    cut("weld", 1.66, 0.35, { pitch: -3, db: -4, out: 0.2 }),
    mass(1, -4, -6),
  ),
  zap1: dish(
    -2,
    hit("discharge", 2.27, 0.35, { pitch: -7, out: 0.2 }),
    cut("weld", 0.76, 0.35, { pitch: -4, db: -4, out: 0.2 }),
    mass(2, -4, -6),
  ),
  aimed: dish(
    -4,
    cut("substation", 2, 0.9, { pitch: 0, bend: 12, into: 0.3, out: 0.12 }),
    cut("arc", 1, 0.8, { pitch: 0, bend: 5, db: -9, late: 0.1, into: 0.4, out: 0.1 }),
  ),
  shut: dish(-3, hit("lamps", 7.1, 0.7, { pitch: -4, out: 0.5 }), mass(0, -5, -6)),
  wire: dish(
    -1,
    hit("chainPlate", 0.38, 0.7, { pitch: 5, out: 0.5 }),
    hit("discharge", 0.8, 0.4, { pitch: -9, db: -2, out: 0.25 }),
    cut("creaks", 4.12, 0.6, { pitch: 3, bend: -14, db: -4, into: 0.005, out: 0.4 }),
  ),
  pylonFall: dish(
    2,
    hit("clang", 0.02, 1, { pitch: -9, out: 0.6 }),
    cut("groan", 4.62, 2.2, { pitch: -3, bend: -4, db: -1, into: 0.03, out: 0.8 }),
    cut("bending", 0.35, 1.9, { pitch: -5, bend: -3, db: -2, late: 0.2, into: 0.08, out: 0.7 }),
    hit("discharge", 0.8, 0.5, { pitch: -8, db: -4, late: 0.12, out: 0.3 }),
  ),
  truss0: dish(
    -1,
    scraps(3, 1.1, -7),
    mass(0, -7, -2),
    hit("pipe", 0.02, 0.6, { pitch: -8, db: -3, out: 0.4 }),
  ),
  truss1: dish(
    -1,
    scraps(6, 1.1, -9),
    mass(1, -8, -2),
    hit("anvil", 0.02, 0.6, { pitch: -13, db: -5, out: 0.4 }),
  ),
  truss2: dish(
    -1,
    scraps(2, 1.1, -5),
    mass(2, -6, -2),
    hit("clang", 0.02, 0.6, { pitch: -6, db: -3, out: 0.4 }),
  ),
  buckle: struck(
    2,
    hit("ironHit", 0.02, 0.9, { pitch: -9, out: 0.5, grit: 1 }),
    hit("anvil", 0.02, 0.7, { pitch: -14, db: -3, out: 0.5 }),
    cut("bending", 0.35, 1.2, { pitch: -9, bend: -4, db: -3, into: 0.01, out: 0.6 }),
    mass(0, -11, 0),
  ),
  towerSnap: struck(
    4,
    blast(-6, 1.6, 0, 0, 3500),
    hit("clang", 0.02, 1, { pitch: -12, db: 0, out: 0.6, grit: 1 }),
    hit("discharge", 0.8, 0.5, { pitch: -10, db: -3, out: 0.3 }),
    boom(-9, 1.4),
  ),
  towerGroan: dish(
    0,
    cut("longCreak", 0.6, 4.4, { pitch: -13, bend: -5, into: 0.3, out: 0.9, swell: -7, grit: 1 }),
    cut("groan", 4.7, 3.9, {
      pitch: -11,
      bend: -4,
      db: -2,
      late: 0.4,
      into: 0.5,
      out: 0.8,
      swell: -5,
    }),
    cut("bending", 0.35, 2.6, { pitch: -13, db: -3, late: 1.6, into: 0.4, out: 0.8 }),
  ),
  towerLand: struck(
    5,
    blast(-12, 2.8, 1, 0, 1600),
    hit("charges", 10.1, 3.4, { pitch: -8, out: 2.2 }),
    boom(-15, 1.4, 0),
    hit("wreckage", 0.1, 3.8, { pitch: -9, db: -1, out: 2.6 }),
    scraps(3, 2, -10, -3, 0.06),
    scraps(6, 2, -8, -5, 0.5),
    cut("rumble", 0.1, 3.4, { pitch: -9, db: -1, late: 0.1, into: 0.1, out: 2.6 }),
  ),
};

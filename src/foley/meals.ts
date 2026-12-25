import type { Cut, Dish } from "./brew.ts";
import { cut, dish, hit, mass } from "./parts.ts";

const rebar = (at: number, pitch: number, db: number) =>
  cut("bending", at, 0.42, { pitch, bend: 5, db, into: 0.01, out: 0.18 });

const crumbs = (near: number, pitch: number, db: number, late = 0) =>
  hit("bricks", near, 0.5, { pitch, db, late, out: 0.3 });

const crunch = (turn: 0 | 1, pitch: number, late: number): Cut[] => [
  hit("smashed", 0.03, 0.32, {
    pitch: pitch - turn * 2,
    late,
    out: 0.18,
    mouth: [1500, 3400, 500],
    grit: 1.2,
  }),
  hit(turn ? "window" : "pane", turn ? 0.56 : 0.1, 0.3, {
    pitch: pitch - 1,
    db: -5,
    late: late + 0.015,
    out: 0.2,
    mouth: [2600, 5200, 900],
  }),
  cut("bending", turn ? 1.1 : 0.35, 0.28, {
    pitch: pitch - 3,
    bend: -4,
    db: -4,
    late,
    into: 0.01,
    out: 0.14,
    mouth: [1200, 3000, 600],
  }),
];

export const MEALS: Record<string, Dish> = {
  futoTear: dish(
    0,
    hit("boxDoor", 3.74, 0.5, { pitch: -3, out: 0.25 }),
    rebar(0.35, -2, -3),
    hit("smashed", 0.03, 0.5, { pitch: -3, db: -2, late: 0.03, out: 0.3 }),
    crumbs(0.65, -3, -6, 0.1),
  ),
  futoChew: dish(
    -3,
    hit("boxDoor", 0.72, 0.28, { pitch: -4, out: 0.15 }),
    ...crunch(0, -4, 0),
    hit("container", 1.39, 0.25, { pitch: -4, db: -3, late: 0.17, out: 0.15 }),
    ...crunch(1, -4, 0.17),
  ),
  kanjoTear: dish(
    0,
    hit("coupling", 1.88, 0.45, { pitch: -1, out: 0.25 }),
    rebar(1.1, 1, -3),
    hit("window", 0.56, 0.5, { pitch: -1, db: -5, late: 0.02, out: 0.3 }),
    crumbs(0.48, -1, -5, 0.08),
  ),
  kanjoChew: dish(
    -3,
    hit("trainDoor", 1.448, 0.3, { pitch: -3, out: 0.15 }),
    ...crunch(1, -1, 0),
    hit("clacks", 6.484, 0.2, { pitch: -3, db: -2, late: 0.17, out: 0.12 }),
    ...crunch(0, -1, 0.17),
  ),
  kaitaiTear: dish(
    0,
    cut("hydraulics", 2.8, 0.45, { pitch: -3, bend: -4, into: 0.006, out: 0.2 }),
    rebar(2, -4, -2),
    hit("ripper", 1.81, 0.5, { pitch: -3, db: -1, late: 0.02, out: 0.3 }),
    crumbs(0.72, -4, -6, 0.1),
  ),
  kaitaiChew: dish(
    -3,
    hit("ripper", 1.56, 0.3, { pitch: -4, out: 0.15 }),
    ...crunch(0, -6, 0),
    cut("hydraulics", 7.76, 0.25, { pitch: -4, bend: -5, db: -5, into: 0.01, out: 0.12 }),
    ...crunch(1, -6, 0.17),
  ),
  gulp: dish(
    -2,
    mass(0, -10),
    cut("groan", 1.7, 0.45, { pitch: -9, bend: -7, db: -4, into: 0.04, out: 0.25, under: 900 }),
  ),
  morsel0: dish(-9, hit("spring", 0.01, 0.32, { pitch: 0, out: 0.25 }), crumbs(0.02, -2, -7)),
  morsel1: dish(-9, hit("spring", 0.01, 0.32, { pitch: 3, out: 0.25 }), crumbs(0.29, -1, -7)),
  morsel2: dish(-9, hit("spring", 0.01, 0.32, { pitch: 5, out: 0.25 }), crumbs(0.72, 0, -7)),
};

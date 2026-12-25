import type { Dish } from "./brew.ts";
import { bell, blast, cut, dish, hit, mass, struck } from "./parts.ts";

const ticks = (count: number, every: number) =>
  Array.from({ length: count }, (_, turn) =>
    hit("flip", 0.35, 0.09, {
      pitch: turn % 2 === 0 ? 0 : -4,
      db: turn % 2 === 0 ? 0 : -3,
      late: turn * every,
      out: 0.04,
    }),
  );

const beep = (late: number, pitch: number, secs = 0.2) =>
  hit("beeper", 0.05, secs, { pitch, late, out: 0.02 });

export const SIGNALS: Record<string, Dish> = {
  come: dish(
    -5,
    cut("airHorn", 2.78, 0.3, { pitch: -3, out: 0.08 }),
    cut("airHorn", 3.35, 0.42, { pitch: -3, late: 0.36, out: 0.15 }),
  ),
  back: dish(-6, beep(0, -5), beep(0.32, -5), beep(0.64, -5)),
  push: dish(-5, cut("plantHorn", 0.45, 0.75, { pitch: -4, into: 0.01, out: 0.25 })),
  thanks: dish(-5, ...ticks(6, 0.33)),
  aye: dish(-6, cut("dieselHorn", 0.27, 0.3, { pitch: -1, into: 0.008, out: 0.12 })),
  convoy: dish(
    -3,
    cut("truckRev", 2.2, 1.6, { pitch: -3, into: 0.03, out: 0.9 }),
    cut("airBrake", 0.02, 0.7, { pitch: 0, db: -9, late: 0.1, out: 0.5, over: 700 }),
    cut("airHorn", 2.78, 0.4, { pitch: -7, db: -6, late: 0.45, out: 0.2 }),
  ),
  brink: dish(
    -1,
    ...bell(-3, 0.4),
    ...bell(2, 0.4, 0, 0.17),
    ...bell(9, 0.9, 1, 0.34),
    mass(1, -8, 0, 0.34),
    cut("cruiseHorn", 0.6, 0.9, { pitch: -5, db: -6, late: 0.34, into: 0.02, out: 0.5 }),
  ),
  slain: struck(
    3,
    blast(-8, 1.6, 0, 0, 2200),
    hit("clang", 0.02, 1, { pitch: -10, out: 0.6, grit: 1 }),
    ...bell(-15, 1.1, -3, 0.12),
    ...bell(-10, 1.1, -4, 0.12),
  ),
  dusk: dish(
    -3,
    hit("lamps", 7.1, 0.9, { pitch: -2, out: 0.6 }),
    cut("raid", 2, 2.6, { pitch: -5, db: -5, into: 0.5, out: 1.2 }),
  ),
  night: dish(
    -2,
    hit("lamps", 7.1, 0.9, { pitch: -6, out: 0.6 }),
    cut("raid", 11.6, 3.2, { pitch: -4, db: -3, into: 0.4, out: 1.4 }),
  ),
  begin: dish(
    0,
    cut("greatHorn", 0.1, 1.6, { pitch: -4, into: 0.01, out: 0.5 }),
    cut("shipHorn", 0.3, 1.6, { pitch: -4, db: -3, into: 0.03, out: 0.6 }),
  ),
};

export const BOARD: Record<string, Dish> = {
  press: dish(
    -7,
    hit("flip", 0.35, 0.12, { out: 0.05 }),
    hit("valve", 0.01, 0.12, { pitch: 2, db: -9, out: 0.08 }),
  ),
  pick: dish(-5, hit("canceler", 0.17, 0.3, { pitch: 0, out: 0.18 }), beep(0.01, 2, 0.07)),
  ready: dish(
    -4,
    hit("canceler", 0.17, 0.35, { pitch: -4, out: 0.2 }),
    ...bell(-3, 0.45, -3, 0.02),
    ...bell(2, 0.7, -3, 0.14),
  ),
  back: dish(-8, hit("spring", 0.01, 0.2, { pitch: -4, out: 0.12 })),
  deny: dish(-6, cut("buzzer", 0.15, 0.22, { pitch: -3, into: 0.004, out: 0.05 })),
  join: dish(-5, ...bell(-3, 0.5), ...bell(0, 0.8, 0, 0.18)),
  count: dish(-5, ...bell(-3, 0.45)),
  print: dish(
    -6,
    cut("printer", 0.12, 1.1, { into: 0.01, out: 0.2 }),
    hit("validator", 0.01, 0.2, { db: -2, late: 1.05, out: 0.12 }),
  ),
};

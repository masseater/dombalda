import type { Dish } from "./brew.ts";
import { cut, dish } from "./parts.ts";

const loop = (secs: number, db: number, ...layers: Dish["layers"]): Dish => ({
  db,
  loop: secs,
  layers,
});

const LAP = 1;
const BEAST = 3.2;
const TOWN = 12;

const held = { into: 0, out: 0 } as const;

const canyon = (wide: number, ...walls: readonly (readonly [late: number, db: number])[]): Dish =>
  dish(
    -6,
    cut("street", 0.017, 1.5, { pitch: -8 + wide, into: 0.001, out: 0.6 }),
    ...walls.map(([late, db], turn) =>
      cut("street", 0.006, 1.3, {
        pitch: -5 - turn - wide,
        db,
        late,
        into: 0.004,
        out: 0.6,
        under: 3600 / (1 + turn * 0.7),
      }),
    ),
  );

export const AIR: Record<string, Dish> = {
  canyonL: canyon(0.25, [0.31, -8], [0.53, -11], [0.86, -14], [1.24, -18]),
  canyonR: canyon(-0.25, [0.37, -8], [0.47, -12], [0.94, -14], [1.13, -18]),
  futoHum: loop(
    BEAST,
    0,
    cut("dieselHill", 0.2, BEAST + LAP, { ...held, pitch: -7, under: 1400 }),
    cut("transformer", 3, BEAST + LAP, { ...held, pitch: -5, db: -6, under: 900 }),
  ),
  kanjoHum: loop(
    BEAST,
    0,
    cut("substation", 1, BEAST + LAP, { ...held, pitch: -2, under: 1600 }),
    cut("chopper", 0.1, BEAST + LAP, { ...held, pitch: -12, db: -4, under: 1500 }),
  ),
  kaitaiHum: loop(
    BEAST,
    0,
    cut("dieselStart", 5, BEAST + LAP, { ...held, pitch: -8, under: 1600 }),
    cut("tracked", 8, BEAST + LAP, { ...held, pitch: -6, db: -7, under: 900 }),
  ),
  kanjoRoll: loop(
    BEAST,
    0,
    cut("clacks", 1, BEAST + LAP, { ...held, pitch: -5, over: 90, under: 3200 }),
  ),
  trainRoll: loop(
    BEAST,
    0,
    cut("express", 16, BEAST + LAP, { ...held, pitch: -5, over: 60 }),
    cut("wheels", 5.6, BEAST + LAP, { ...held, pitch: -6, db: -9, over: 300 }),
  ),
  kaitaiRoll: loop(
    BEAST,
    0,
    cut("tracks", 1.9, BEAST + LAP, { ...held, pitch: -5, over: 90, under: 3600 }),
  ),
  day: loop(
    TOWN,
    -4,
    cut("harbour", 10, TOWN + LAP, { ...held, over: 70 }),
    cut("cicadas", 20, TOWN + LAP, { ...held, db: -13, over: 1800 }),
  ),
  dusk: loop(
    TOWN,
    -4,
    cut("downtown", 60, TOWN + LAP, { ...held, over: 70 }),
    cut("cicadas", 60, TOWN + LAP, { ...held, pitch: -3, db: -10, over: 1800 }),
  ),
  night: loop(
    TOWN,
    -4,
    cut("harbourNight", 150, TOWN + LAP, { ...held, over: 60 }),
    cut("crickets", 30, TOWN + LAP, { ...held, db: -12, over: 1800 }),
  ),
  alarms: loop(
    TOWN,
    -4,
    cut("sirens", 14, TOWN + LAP, { ...held, over: 380, lift: [900, 5] }),
    cut("beeper", 0.05, TOWN + LAP, { ...held, pitch: 4, db: -16, under: 1800 }),
  ),
};

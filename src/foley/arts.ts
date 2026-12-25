import type { Cut, Dish } from "./brew.ts";
import { bell, blast, boom, cut, dish, hit, later, mass, scraps, wind, struck } from "./parts.ts";

const chimes = (count: number, every: number, db: number): Cut[] =>
  Array.from({ length: count }, (_, turn) =>
    bell(turn % 2 ? -3 : 0, every * 1.15, db + turn * 0.8, turn * every),
  ).flat();

const beeps = (count: number, every: number, pitch: number, db: number) =>
  Array.from({ length: count }, (_, turn) =>
    hit("beeper", 0.05 + 0.643 * turn, every * 0.55, {
      pitch: pitch + turn,
      db: db + turn,
      late: turn * every,
      out: 0.02,
    }),
  );

export const ARTS: Record<string, Dish> = {
  futoA: dish(
    -1,
    wind(0.5, 0.7, -5, -1),
    hit("chainClick", 0.35, 0.9, { pitch: -3, db: -5, out: 0.4 }),
    cut("actuator", 1, 0.6, { pitch: -8, bend: 9, db: -6, into: 0.03, out: 0.3 }),
    hit("boxDoor", 3.74, 0.4, { pitch: -4, db: -7, out: 0.3 }),
  ),
  crate: struck(
    3,
    boom(-5, 1.3),
    hit("container", 5.98, 0.9, { pitch: -5, db: 1, out: 0.5, grit: 1 }),
    hit("boxDoor", 0.72, 0.7, { pitch: -9, db: -3, late: 0.02, out: 0.4 }),
    blast(-6, 0.9, -1, 0, 1100),
    scraps(3, 1.2, -4, -6, 0.05),
  ),
  futoB: dish(
    -2,
    wind(1.3, 0.55, -5),
    cut("actuator", 1, 0.5, { pitch: -12, bend: 6, db: -7, into: 0.03, out: 0.2 }),
  ),
  clamp: struck(
    1,
    hit("trainDoor", 1.448, 0.4, { pitch: -6, out: 0.2, grit: 1 }),
    hit("anvil", 0.02, 0.6, { pitch: -10, db: -3, out: 0.4 }),
    mass(0, -7, -2),
    hit("chainPlate", 0.38, 0.7, { pitch: -4, db: -8, late: 0.05, out: 0.4 }),
  ),
  futoCharge: dish(
    0,
    cut("cruiseHorn", 0.6, 0.9, {
      pitch: -9,
      bend: 7,
      into: 0.7,
      out: 0.02,
      mouth: [260, 900, 3400],
    }),
    cut("buzzer", 0.2, 0.9, { pitch: -5, bend: 3, db: -8, into: 0.8, out: 0.02 }),
    cut("rumble", 0.4, 0.9, {
      pitch: 0,
      bend: 8,
      db: -4,
      into: 0.8,
      out: 0.02,
      over: 200,
      under: 2600,
    }),
  ),
  futoUlt: dish(
    3,
    cut("shipHorn", 0.4, 1.2, {
      pitch: -2,
      bend: 2,
      into: 0.006,
      out: 0.6,
      growl: { jar: "hoeRam", at: 1.75, pitch: 6, depth: 0.5 },
      mouth: [900, 3600, 900],
      grit: 1.2,
    }),
    blast(-7, 1, -1, 0, 1200),
    boom(-6, 1.1, -1),
    hit("smashed", 0.03, 0.9, { pitch: -4, db: -5, out: 0.5 }),
  ),
  futoQuake: struck(
    4,
    blast(-9, 2.4, 1, 0, 2400),
    boom(-10, 1.4),
    hit("charges", 10.1, 2.4, { pitch: -5, db: -1, out: 1.4 }),
    hit("debris", 0.1, 2.6, { pitch: -6, db: -3, late: 0.04, out: 1.4 }),
    scraps(1, 1.6, -7, -7, 0.12),
    hit("container", 1.92, 0.8, { pitch: -9, db: -4, out: 0.5 }),
  ),
  kanjoA: dish(
    0,
    cut("clacks", 9.8, 1.3, { pitch: -4, bend: 7, into: 0.02, out: 0.5, over: 90 }),
    cut("chopper", 0.4, 1.2, { pitch: -9, bend: 14, db: -4, into: 0.03, out: 0.4 }),
    cut("trainHorn", 3.9, 0.7, {
      pitch: -3,
      db: -3,
      into: 0.01,
      out: 0.4,
      mouth: [900, 4200, 1100],
    }),
    mass(0, -8, -2),
  ),
  kanjoB: dish(
    -1,
    cut("wheels", 2, 1.9, { pitch: -5, bend: -2, into: 0.05, out: 0.5, over: 500 }),
    cut("screech", 5, 1.9, { pitch: -4, bend: -4, db: -4, into: 0.08, out: 0.6, over: 1400 }),
    cut("clacks", 6.3, 1.9, { pitch: -6, bend: 4, db: -2, into: 0.03, out: 0.6, under: 2600 }),
  ),
  kanjoCharge: dish(
    0,
    ...chimes(4, 0.225, 0),
    cut("chopper", 0.2, 0.9, { pitch: -16, bend: 24, db: -4, into: 0.7, out: 0.02 }),
    cut("rumble", 0.6, 0.9, {
      pitch: 1,
      bend: 9,
      db: -5,
      into: 0.8,
      out: 0.02,
      over: 220,
      under: 3000,
    }),
  ),
  kanjoUlt: dish(
    3,
    cut("trainHorn", 3.95, 1.9, { pitch: -2, bend: -4, into: 0.004, out: 0.9, grit: 1.2 }),
    cut("express", 14, 2, { pitch: -2, bend: -3, db: 1, into: 0.02, out: 0.9, grit: 0.8 }),
    cut("clacks", 10.6, 1.8, { pitch: -3, db: -1, into: 0.01, out: 0.7 }),
    blast(-6, 1.2, -1, 0, 1000),
    cut("screech", 4.4, 1.6, { pitch: -3, bend: -5, db: -8, into: 0.02, out: 0.8, over: 1500 }),
  ),
  kaitaiA: dish(
    0,
    cut("hydraulics", 4.7, 0.9, { pitch: -4, bend: 3, into: 0.02, out: 0.3 }),
    cut("squeaks", 6.1, 0.8, { pitch: -4, db: -5, late: 0.08, into: 0.05, out: 0.3, over: 400 }),
    hit("ironHit", 0.02, 0.5, { pitch: -4, db: -2, out: 0.3 }),
    hit("chainClick", 0.35, 0.5, { pitch: -6, db: -8, late: 0.05, out: 0.25 }),
  ),
  kaitaiB: dish(
    -1,
    cut("actuator", 1, 1.7, { pitch: -7, bend: 4, db: -4, into: 0.05, out: 0.4 }),
    ...[0, 0.22, 0.44, 0.66, 0.88, 1.1].map((late, turn) =>
      wind(0.3 + turn * 0.3, 0.42, -3 - (turn % 2), -1 + (turn % 2), late),
    ),
    hit("chainClick", 0.35, 1.5, { pitch: -8, db: -9, out: 0.4 }),
  ),
  kaitaiCharge: dish(
    0,
    ...beeps(4, 0.225, -2, -2),
    cut("idleRev", 11.3, 0.9, { pitch: -6, bend: 5, db: -1, into: 0.7, out: 0.02, grit: 1 }),
    cut("rumble", 0.8, 0.9, {
      pitch: -1,
      bend: 8,
      db: -5,
      into: 0.8,
      out: 0.02,
      over: 200,
      under: 2600,
    }),
  ),
  kaitaiUlt: dish(
    2,
    cut("idleRev", 12, 1.2, {
      pitch: -3,
      bend: -2,
      into: 0.006,
      out: 0.6,
      growl: { jar: "jackhammer", at: 1, pitch: 0, depth: 0.7 },
      mouth: [700, 3800, 700],
      grit: 1.8,
    }),
    cut("plantHorn", 0.5, 1.1, { pitch: -10, bend: -2, db: -3, into: 0.006, out: 0.6, grit: 1 }),
    mass(0, -8, -2),
  ),
  charges: struck(
    4,
    ...later(0, [blast(-5, 1.6, 0, 0, 5000), mass(0, -10)]),
    ...later(0.13, [hit("charges", 10.1, 1.8, { pitch: -3, out: 1 })], -1),
    ...later(0.27, [blast(-8, 1.8, 0, 0, 3000)], 0),
    cut("rumble", 0.2, 2.6, { pitch: -4, db: -3, late: 0.35, into: 0.1, out: 1.6, grit: 0.8 }),
    hit("wreckage", 0.1, 2.6, { pitch: -4, db: -4, late: 0.3, out: 1.5 }),
  ),
  leap: dish(
    -1,
    cut("airBrake", 0.02, 0.7, { pitch: -5, db: -3, into: 0.004, out: 0.5, over: 300 }),
    mass(1, -9, 1),
    wind(1, 0.6, -6, -2, 0.03),
  ),
};

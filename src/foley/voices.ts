import type { Cut, Dish } from "./brew.ts";
import { boom, cut, dish, hit, later, mass, scraps, struck } from "./parts.ts";

const JACK = { jar: "jackhammer", at: 1, depth: 0.7 } as const;
const PURR = { jar: "hoeRam", at: 1.75, depth: 0.55 } as const;

const FUTO: readonly Cut[] = [
  cut("shipHorn", 0.35, 2, {
    pitch: -4,
    bend: -2,
    into: 0.06,
    out: 0.7,
    growl: { ...PURR, pitch: 5 },
    mouth: [420, 2600, 520],
    grit: 0.9,
  }),
  cut("cruiseHorn", 0.6, 2, {
    pitch: -8,
    bend: -1.5,
    db: -3,
    into: 0.08,
    out: 0.7,
    mouth: [300, 1700, 380],
  }),
  cut("groan", 4.7, 1.9, { pitch: -5, db: -7, into: 0.2, out: 0.7, over: 200 }),
  hit("container", 1.92, 0.5, { pitch: -5, db: -8, out: 0.3 }),
];

const KANJO: readonly Cut[] = [
  cut("trainHorn", 0.12, 1.6, {
    pitch: -3,
    bend: -1.5,
    into: 0.03,
    out: 0.6,
    growl: { ...JACK, pitch: 9, depth: 0.45 },
    mouth: [700, 5200, 900],
    grit: 0.8,
  }),
  cut("expressHorn", 0.1, 1.9, { pitch: -9, bend: -2, db: -6, into: 0.05, out: 0.8 }),
  cut("screech", 4.4, 1.9, {
    pitch: -9,
    bend: 3,
    db: -5,
    into: 0.25,
    out: 0.7,
    over: 1200,
    mouth: [1500, 7000, 1800],
  }),
  cut("squeal", 1.35, 1.1, {
    pitch: -7,
    bend: 2,
    db: -7,
    late: 0.1,
    into: 0.12,
    out: 0.5,
    over: 900,
  }),
  hit("coupling", 1.88, 0.5, { pitch: -4, db: -9, out: 0.3 }),
];

const KAITAI: readonly Cut[] = [
  cut("idleRev", 11.95, 1.9, {
    pitch: -4,
    bend: -3,
    into: 0.05,
    out: 0.7,
    growl: { ...JACK, pitch: 0 },
    mouth: [380, 3000, 420],
    grit: 1.5,
  }),
  cut("plantHorn", 0.5, 1.5, {
    pitch: -13,
    bend: -3,
    db: -3,
    into: 0.08,
    out: 0.6,
    growl: { ...JACK, pitch: -2, at: 3, depth: 0.85 },
    mouth: [500, 3400, 600],
    grit: 1.2,
  }),
  cut("creaks", 4.12, 1, {
    pitch: -6,
    bend: -3,
    db: -8,
    late: 0.05,
    into: 0.05,
    out: 0.5,
    over: 400,
  }),
  mass(1, -8, -7),
];

const roar = (layers: readonly Cut[], db = 1): Dish => dish(db, ...layers);

const start = (pitch: number, db: number): Cut =>
  hit("dieselStart", 1.1, 1.5, { pitch, db, out: 0.6 });

const ground: readonly Cut[] = [boom(-14, 1.4), mass(2, -12), mass(0, -14, -3, 0.09)];

const latches = (jar: Cut["jar"], near: number, pitch: number): Cut[] =>
  [0.38, 0.47, 0.6].map((late, turn) =>
    hit(jar, near, 0.36, { pitch: pitch + turn * 1.5, db: -7 + turn * 1.5, late, out: 0.24 }),
  );

const sigh = (late: number): Cut =>
  cut("airBrake", 0.02, 0.8, {
    pitch: -4,
    db: -12,
    late,
    into: 0.02,
    out: 0.6,
    over: 700,
  });

const grown = (...layers: readonly Cut[]): Dish => struck(3, ...ground, ...layers, sigh(0.62));

export const VOICES: Record<string, Dish> = {
  futoGrow: grown(
    cut("shipHorn", 0.38, 1.35, {
      pitch: 0,
      bend: -5,
      into: 0.012,
      out: 0.6,
      growl: { ...PURR, pitch: 5 },
      mouth: [500, 3200, 420],
      grit: 1.1,
    }),
    cut("cruiseHorn", 0.7, 1.5, {
      pitch: -12,
      db: -3,
      late: 0.18,
      into: 0.25,
      out: 0.8,
      mouth: [260, 1500, 380],
      grit: 0.8,
    }),
    ...latches("container", 1.92, -4),
  ),
  kanjoGrow: grown(
    cut("trainHorn", 0.14, 1.2, {
      pitch: 0,
      bend: -5,
      into: 0.012,
      out: 0.55,
      growl: { ...JACK, pitch: 9, depth: 0.45 },
      mouth: [800, 5200, 700],
      grit: 0.9,
    }),
    cut("expressHorn", 0.2, 1.4, {
      pitch: -14,
      db: -3,
      late: 0.18,
      into: 0.25,
      out: 0.8,
      grit: 0.8,
    }),
    ...latches("coupling", 1.88, -4),
  ),
  kaitaiGrow: grown(
    cut("idleRev", 12, 1.3, {
      pitch: 0,
      bend: -6,
      into: 0.012,
      out: 0.6,
      growl: { ...JACK, pitch: 1 },
      mouth: [420, 3400, 420],
      grit: 1.6,
    }),
    cut("plantHorn", 0.5, 1.3, {
      pitch: -17,
      db: -3,
      late: 0.18,
      into: 0.25,
      out: 0.7,
      growl: { ...JACK, pitch: -5, at: 3, depth: 0.8 },
      grit: 1.2,
    }),
    ...latches("ripper", 1.81, -4),
  ),
  futoRoar: roar(FUTO),
  kanjoRoar: roar(KANJO),
  kaitaiRoar: roar(KAITAI),
  futoHurt0: dish(
    0,
    cut("greatHorn", 0.2, 0.55, {
      pitch: -5,
      bend: -5,
      out: 0.3,
      growl: { ...PURR, pitch: 8 },
      mouth: [900, 2400, 400],
    }),
    hit("container", 5.98, 0.45, { pitch: -5, db: -4, out: 0.3 }),
  ),
  futoHurt1: dish(
    0,
    cut("shipHorn", 0.6, 0.6, {
      pitch: 1,
      bend: -7,
      into: 0.01,
      out: 0.35,
      growl: { ...PURR, pitch: 7 },
      mouth: [1000, 2000, 350],
    }),
    cut("bending", 0.35, 0.5, { pitch: -3, db: -5, out: 0.3 }),
  ),
  kanjoHurt0: dish(
    0,
    cut("squeal", 1.5, 0.5, { pitch: -5, bend: -6, into: 0.008, out: 0.3, over: 700, grit: 0.7 }),
    cut("trainHorn", 0.3, 0.35, { pitch: -1, bend: -6, db: -4, into: 0.006, out: 0.2 }),
  ),
  kanjoHurt1: dish(
    0,
    cut("squeal", 2, 0.55, { pitch: -8, bend: 5, into: 0.008, out: 0.3, over: 700, grit: 0.7 }),
    cut("expressHorn", 0.15, 0.45, { pitch: -4, bend: -5, db: -4, into: 0.006, out: 0.25 }),
  ),
  kaitaiHurt0: dish(
    0,
    cut("idleRev", 12.1, 0.55, {
      pitch: -1,
      bend: -6,
      into: 0.01,
      out: 0.3,
      growl: { ...JACK, pitch: 2 },
      grit: 1.6,
    }),
    cut("hydraulics", 2.85, 0.45, { pitch: 1, bend: -8, db: -5, into: 0.01, out: 0.25 }),
  ),
  kaitaiHurt1: dish(
    0,
    cut("plantHorn", 0.6, 0.5, {
      pitch: -9,
      bend: -7,
      into: 0.01,
      out: 0.3,
      growl: { ...JACK, pitch: 0, depth: 0.85 },
      grit: 1.4,
    }),
    cut("creaks", 4.2, 0.45, { pitch: -4, bend: -4, db: -6, into: 0.01, out: 0.25 }),
  ),
  futoFall: dish(
    2,
    cut("shipHorn", 0.5, 2.6, {
      pitch: -3,
      bend: -14,
      into: 0.02,
      out: 1.2,
      growl: { ...PURR, pitch: 2 },
      mouth: [1200, 1800, 240],
      grit: 1,
    }),
    boom(-9, 1.3, -1),
    scraps(3, 1.6, -5, -4, 0.55),
    hit("container", 4.7, 1.2, { pitch: -6, db: -3, late: 0.95, out: 0.6 }),
    mass(0, -11, 0, 0.96),
  ),
  kanjoFall: dish(
    2,
    cut("trainHorn", 0.2, 1.7, { pitch: -4, bend: -11, into: 0.01, out: 0.9, grit: 1 }),
    cut("screech", 6.4, 2.2, {
      pitch: -6,
      bend: -10,
      db: -4,
      into: 0.05,
      out: 1.1,
      over: 600,
    }),
    boom(-8, 1.3, -2),
    ...[0.55, 0.64, 0.73, 0.82, 0.91].map((late, turn) =>
      mass((turn % 3) as 0 | 1 | 2, -9, -3, late),
    ),
    scraps(4, 1.4, -4, -5, 0.6),
    cut("airBrake", 0.02, 1.6, { pitch: -4, db: -8, late: 1, into: 0.05, out: 1.1, over: 500 }),
  ),
  kaitaiFall: dish(
    2,
    cut("idleRev", 12, 2.2, {
      pitch: -3,
      bend: -13,
      into: 0.02,
      out: 1.1,
      growl: { ...JACK, pitch: -5, depth: 0.9 },
      grit: 1.8,
    }),
    boom(-10, 1.3, -1),
    hit("ripper", 1.4, 1, { pitch: -5, db: -3, late: 0.9, out: 0.5 }),
    mass(2, -12, 1, 0.92),
    mass(1, -11, -1, 1.16),
    scraps(6, 1.4, -5, -4, 1),
  ),
  futoRise: dish(
    -1,
    ...later(0.75, [
      cut("shipHorn", 0.35, 0.9, { pitch: -4, into: 0.05, out: 0.4, mouth: [420, 1900, 600] }),
    ]),
    start(-3, 0),
    hit("chainClick", 0.35, 1, { pitch: -5, db: -8, out: 0.5 }),
  ),
  kanjoRise: dish(
    -1,
    cut("chopper", 0.2, 1.3, { pitch: -14, bend: 16, into: 0.2, out: 0.4 }),
    hit("trainDoor", 1.448, 0.6, { pitch: -2, db: -1, out: 0.3 }),
    cut("trainHorn", 0.12, 0.35, { pitch: -3, db: -3, late: 1, out: 0.2 }),
  ),
  kaitaiRise: dish(
    -1,
    start(-6, 0),
    cut("hydraulics", 5, 0.8, { pitch: -5, bend: 4, db: -5, late: 0.8, into: 0.05, out: 0.3 }),
    hit("tracks", 8.958, 0.6, { pitch: -5, db: -5, late: 1.1, out: 0.3 }),
  ),
};

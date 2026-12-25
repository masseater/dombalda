import type { JarId } from "#/studio/index.ts";
import type { Cut, Dish } from "./brew.ts";

type More = Omit<Cut, "jar" | "at" | "secs" | "snap">;

export const cut = (jar: JarId, at: number, secs: number, more: More = {}): Cut => ({
  jar,
  at,
  secs,
  ...more,
});

export const hit = (jar: JarId, near: number, secs: number, more: More = {}): Cut => ({
  ...cut(jar, near, secs, more),
  snap: true,
});

export const dish = (db: number, ...layers: readonly Cut[]): Dish => ({ db, layers });

export const struck = (db: number, ...layers: readonly Cut[]): Dish => ({ db, layers, punch: 6 });

export const later = (late: number, layers: readonly Cut[], db = 0): Cut[] =>
  layers.map((layer) => ({
    ...layer,
    late: (layer.late ?? 0) + late,
    db: (layer.db ?? 0) + db,
  }));

export const mass = (turn: 0 | 1 | 2, pitch: number, db = 0, late = 0): Cut =>
  hit("thud", [0.7, 2.65, 4.55][turn]!, 0.55, {
    pitch,
    db,
    late,
    out: 0.3,
    lift: [190, 9],
    grit: 3,
  });

export const blast = (pitch: number, secs: number, db = 0, late = 0, under = 9000): Cut =>
  hit("blast", 2.2, secs, { pitch, db, late, out: secs * 0.6, under });

export const boom = (pitch: number, secs: number, db = 0, late = 0): Cut =>
  hit("steelBoom", 0.05, secs, { pitch, db, late, out: secs * 0.5, grit: 0.8 });

export const wind = (at: number, secs: number, pitch: number, db = 0, late = 0): Cut =>
  cut("rumble", at, secs, {
    pitch,
    db,
    late,
    into: secs * 0.45,
    out: secs * 0.5,
    over: 160,
    under: 1700,
  });

const SCRAPS = [0.04, 2.5, 4.77, 8.0, 10.85, 12.1, 15.25] as const;
export const scraps = (turn: number, secs: number, pitch: number, db = 0, late = 0): Cut =>
  hit("scrap", SCRAPS[turn % SCRAPS.length]!, secs, {
    pitch,
    db,
    late,
    out: secs * 0.6,
    over: 380,
  });

export const bell = (note: number, secs: number, db = 0, late = 0): Cut[] => [
  hit("handBell", 0, secs, { pitch: note - 7.85, db, late, out: secs * 0.6, over: 260 }),
  hit("cowbell", 0, 0.22, { pitch: note + 0.2, db: db - 5, late, out: 0.14 }),
];

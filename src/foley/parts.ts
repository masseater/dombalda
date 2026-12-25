import type { JarId, LineId } from "#/studio/index.ts";
import type { Cut, Dish, Played, Strike, Trim } from "./brew.ts";

export function cut(
  jar: JarId | LineId,
  at: number,
  secs: number,
  more: Trim & Partial<Pick<Cut, "pitch" | "bend">> = {},
): Cut {
  return { jar, at, secs, ...more };
}

export function band(secs: number, strikes: readonly Strike[], more: Trim = {}): Played {
  return { band: strikes, secs, ...more };
}

export const dish = (...layers: (Cut | Played)[]): Dish => ({ layers });
export const louder = (made: Dish, db: number, dirt = 0): Dish => ({ ...made, db, dirt });

const PASSES = [0.327, 1.379, 2.375, 3.507, 4.753, 8.066, 9.27, 10.331, 11.514, 12.551] as const;
const COMING = 0.035;

const passing = (peak: number, pitch: number) => peak - COMING * 2 ** (pitch / 12);

export const air = (turn: number, pitch: number, db: number, late = 0, secs = 0.13) =>
  cut("whoosh", passing(PASSES[turn % PASSES.length]!, pitch), secs, {
    pitch,
    db,
    late,
    into: 0.012,
    out: 0.06,
    over: 260,
  });

export const gust = (pitch: number, db: number, late = 0, secs = 0.17) =>
  cut("swoosh", passing(0.072, pitch), secs, {
    pitch,
    db,
    late,
    into: 0.012,
    out: 0.08,
    over: 180,
  });

export const spit = (pitch: number, db: number, late = 0, secs = 0.13) =>
  cut("breath", 0.532 - 0.02 * 2 ** (pitch / 12), secs, {
    pitch,
    db,
    late,
    into: 0.006,
    out: 0.08,
    over: 700,
  });

export const knock = (shift: number, db: number, late = 0) =>
  band(0.16, [{ by: "tight", shift, force: 0.7 }], { db, late, out: 0.08 });

export const boom = (db: number, late = 0, secs = 0.7) =>
  band(secs, [{ by: "odaiko", force: 1 }], { db, late, out: 0.3 });

export const wet = (db: number, late = 0, pitch = 0, secs = 0.45) =>
  cut("splash", 0.03, secs, { pitch, db, late, out: 0.2, over: 240 });

export const plop = (at: number, pitch: number, db = 0, late = 0) =>
  cut("plop", at, 0.07, { pitch, db, late, out: 0.035 });

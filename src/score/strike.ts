import type { Wave } from "#/studio/index.ts";
import type { Name } from "./band.ts";
import { pitchOf } from "./notation.ts";
import type { Beat } from "./notation.ts";
import { blend, METER, perform } from "./perform.ts";

export interface Strike {
  by: Name;
  at?: number;
  note?: string;
  shift?: number;
  force?: number;
  secs?: number;
}

export function struck(strikes: readonly Strike[], secs: number): Wave {
  const parts: Partial<Record<Name, Beat[]>> = {};
  for (const { by, at = 0, note, shift = 0, force = 0.8, secs: beats = 0.2 } of strikes)
    (parts[by] ??= []).push({
      at,
      beats,
      pitches: note === undefined ? [shift] : note.split("+").map(pitchOf),
      force,
    });
  return blend(perform({ bars: secs / METER, parts }, 60, 0, 0).waves);
}

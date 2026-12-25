import { crestOf, drive, limit, squeeze } from "./dynamics.ts";
import type { Squeeze } from "./dynamics.ts";
import { tone } from "./filter.ts";
import type { Band } from "./filter.ts";
import { loudness } from "./meter.ts";
import { blank, boost, lay, lengthOf, widen } from "./wave.ts";
import type { Wave } from "./wave.ts";

export interface Strip {
  db?: number;
  pan?: number;
  width?: number;
  bands?: readonly Band[];
  squeeze?: Squeeze;
  drive?: number;
}

export function dress(wave: Wave, strip: Strip): Wave {
  if (strip.bands) tone(wave, strip.bands);
  if (strip.squeeze) squeeze(wave, strip.squeeze);
  if (strip.drive) drive(wave, strip.drive);
  if (strip.width !== undefined) widen(wave, strip.width);
  const out = blank(lengthOf(wave));
  lay(out, wave, 0, 10 ** ((strip.db ?? 0) / 20), strip.pan ?? 0);
  return out;
}

export interface Finish {
  bands?: readonly Band[];
  squeeze?: Squeeze;
  lufs: number;
  ceiling: number;
}

export function finish(wave: Wave, { bands = [], squeeze: glue, lufs, ceiling }: Finish): Wave {
  tone(wave, bands);
  if (glue) squeeze(wave, glue);
  for (let pass = 0; pass < 4; pass++) {
    boost(wave, lufs - loudness(wave));
    if (crestOf(wave) > ceiling) limit(wave, ceiling);
  }
  return wave;
}

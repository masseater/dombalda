import { blank, lay, lengthOf, RATE, samples } from "#/studio/index.ts";
import type { Wave } from "#/studio/index.ts";

const MARK = 0.05;
const START = 0.25;

export const tidy = (secs: number) => Math.round(secs * 1e5) / 1e5;

function marked(wave: Wave): void {
  const at = samples(MARK);
  for (const data of wave)
    for (let step = -12; step <= 12; step++)
      data[at + step] = 0.8 * Math.cos((step / 13) * (Math.PI / 2)) ** 2;
}

export function strung(pieces: readonly Wave[], gap = 0): { wave: Wave; spots: number[] } {
  const space = samples(gap);
  const total = pieces.reduce((sum, piece) => sum + lengthOf(piece) + space, samples(START));
  const wave = blank(total);
  marked(wave);
  let at = samples(START);
  const spots = pieces.map((piece) => {
    const spot = at / RATE;
    lay(wave, piece, at);
    at += lengthOf(piece) + space;
    return spot;
  });
  return { wave, spots };
}

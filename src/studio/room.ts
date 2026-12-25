import { diceOf } from "#/rules/index.ts";
import { convolve } from "./fft.ts";
import { sweep } from "./filter.ts";
import { blank, each, lengthOf, RATE, samples } from "./wave.ts";
import type { Wave } from "./wave.ts";

export interface Hall {
  secs: number;
  bright: number;
  dark: number;
  near: number;
  before: number;
  seed: number;
}

export function hall({ secs, bright, dark, near, before, seed }: Hall): Wave {
  const dice = diceOf(seed);
  const start = samples(before);
  const tail = blank(samples(secs * 1.15));
  each(tail, (_, at) => {
    const swell = Math.min(1, at / samples(0.018));
    return (
      (dice.next() + dice.next() - dice.next() - dice.next()) *
      swell *
      10 ** ((-3 * at) / (secs * RATE))
    );
  });
  sweep(tail, "low", (share) => bright * (dark / bright) ** Math.min(1, share * 1.6), 0.7);
  sweep(tail, "high", () => 130, 0.7);
  const power = Math.sqrt(tail[0].reduce((sum, value) => sum + value * value, 0));
  const out = blank(lengthOf(tail) + start);
  for (const side of [0, 1] as const)
    for (let at = 0; at < tail[side].length; at++) out[side][at + start] = tail[side][at]! / power;
  for (let bounce = 0; bounce < 14; bounce++) {
    const at = samples(before * 0.4 + 0.004 + 0.052 * ((bounce + dice.next()) / 14) ** 1.4);
    const pan = dice.next() * 2 - 1;
    const loud = near * 0.8 ** bounce * (dice.next() < 0.5 ? -1 : 1);
    out[0][at]! += loud * Math.sqrt((1 - pan) / 2);
    out[1][at]! += loud * Math.sqrt((1 + pan) / 2);
  }
  return out;
}

export function echo(wave: Wave, room: Wave): Wave {
  const length = lengthOf(wave);
  return [convolve(wave[0], room[0]).slice(0, length), convolve(wave[1], room[1]).slice(0, length)];
}

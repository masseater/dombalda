import { convolve } from "./fft.ts";
import { dbOf, gainOf, RATE, samples } from "./wave.ts";
import type { Wave } from "./wave.ts";

export function drive(wave: Wave, amount: number): Wave {
  const scale = 1 / Math.tanh(amount);
  for (const data of new Set(wave))
    for (let at = 0; at < data.length; at++) data[at] = Math.tanh(data[at]! * amount) * scale;
  return wave;
}

const PHASES = 4;
const REACH = 12;
const TAPS = Array.from({ length: PHASES }, (_, phase) =>
  Float64Array.from({ length: REACH * 2 }, (_, at) => {
    const x = at - REACH + 1 - phase / PHASES;
    const window = 0.5 + 0.5 * Math.cos((Math.PI * x) / REACH);
    return Math.abs(x) >= REACH
      ? 0
      : x === 0
        ? 1
        : (Math.sin(Math.PI * x) / (Math.PI * x)) * window;
  }),
);

function crests(data: Float32Array): Float32Array {
  const out = new Float32Array(data.length);
  for (let at = 0; at < data.length; at++) {
    let most = Math.abs(data[at]!);
    if (most > 0.05)
      for (let phase = 1; phase < PHASES; phase++) {
        const taps = TAPS[phase]!;
        let sum = 0;
        for (let tap = 0; tap < taps.length; tap++)
          sum += (data[at + tap - REACH + 1] ?? 0) * taps[tap]!;
        most = Math.max(most, Math.abs(sum));
      }
    out[at] = most;
  }
  return out;
}

export function crestOf(wave: Wave): number {
  let most = 0;
  for (const data of wave) for (const crest of crests(data)) if (crest > most) most = crest;
  return dbOf(most);
}

export function limit(wave: Wave, ceiling: number, release = 0.12): Wave {
  const top = gainOf(ceiling);
  const [left, right] = wave;
  const ahead = samples(0.004);
  const peaks = crests(left);
  const others = crests(right);
  const length = left.length;
  const wish = new Float32Array(length + ahead);
  for (let at = 0; at < length; at++) wish[at] = top / Math.max(top, peaks[at]!, others[at]!);
  wish.fill(1, length);
  const lowest = new Float32Array(length + ahead);
  const line: number[] = [];
  let head = 0;
  for (let at = 0; at < wish.length; at++) {
    while (line.length > head && wish[line.at(-1)!]! >= wish[at]!) line.pop();
    line.push(at);
    if (line[head]! < at - ahead) head += 1;
    lowest[at] = wish[line[head]!]!;
  }
  const rise = Math.exp(-1 / (release * RATE));
  let gain = 1;
  for (let at = 0; at < lowest.length; at++) {
    gain = lowest[at]! < gain ? lowest[at]! : lowest[at]! + (gain - lowest[at]!) * rise;
    lowest[at] = 1 - gain;
  }
  const smooth = new Float32Array(ahead);
  for (let at = 0; at < ahead; at++)
    smooth[at] = (1 - Math.cos((2 * Math.PI * (at + 0.5)) / ahead)) / ahead;
  const shaped = convolve(lowest, smooth);
  for (let at = 0; at < length; at++) {
    const share = 1 - shaped[at + ahead - 1]!;
    left[at]! *= share;
    right[at]! *= share;
  }
  return wave;
}

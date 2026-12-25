import { crestOf } from "./dynamics.ts";
import { powersOf } from "./fft.ts";
import { curve } from "./filter.ts";
import { lengthOf, RATE, samples } from "./wave.ts";
import type { Wave } from "./wave.ts";

const SHELF = [
  1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585,
] as const;
const DEEP = [1, -2, 1, -1.99004745483398, 0.99007225036621] as const;

function blocks(wave: Wave, span: number, hop: number): number[] {
  const weighted = wave.map((data) => {
    const copy = data.slice();
    curve(copy, SHELF);
    curve(copy, DEEP);
    return copy;
  });
  const out: number[] = [];
  const length = lengthOf(wave);
  for (let from = 0; from + span <= Math.max(length, span); from += hop) {
    let sum = 0;
    for (const data of weighted)
      for (let at = from; at < Math.min(length, from + span); at++) sum += data[at]! ** 2;
    out.push(sum / span);
  }
  return out;
}

const lufs = (power: number) => -0.691 + 10 * Math.log10(Math.max(power, 1e-12));
const mean = (values: readonly number[]) =>
  values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);

export function loudness(wave: Wave): number {
  const powers = blocks(wave, samples(0.4), samples(0.1));
  const heard = powers.filter((power) => lufs(power) > -70);
  const gate = lufs(mean(heard)) - 10;
  return lufs(mean(heard.filter((power) => lufs(power) > gate)));
}

export function loudest(wave: Wave, secs = 0.4): number {
  return lufs(Math.max(...blocks(wave, samples(secs), samples(0.05))));
}

export function octaves(wave: Wave): Record<string, number> {
  const size = 8192;
  const mid = Float32Array.from(wave[0], (value, at) => (value + wave[1][at]!) / 2);
  const sums = new Float64Array(size / 2);
  for (let from = 0; from + size <= mid.length; from += size / 2)
    powersOf(mid, from, size).forEach((power, at) => (sums[at]! += power));
  const total = sums.reduce((sum, power) => sum + power, 0);
  const out: Record<string, number> = {};
  for (const hz of [31, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]) {
    let sum = 0;
    for (let at = 1; at < sums.length; at++) {
      const here = (at * RATE) / size;
      if (here >= hz / Math.SQRT2 && here < hz * Math.SQRT2) sum += sums[at]!;
    }
    out[hz] = Math.round(100 * Math.log10(Math.max(sum / total, 1e-9))) / 10;
  }
  return out;
}

export function centroid(wave: Wave): number {
  const size = 8192;
  let top = 0;
  let all = 0;
  for (let from = 0; from + size <= wave[0].length; from += size / 2)
    powersOf(wave[0], from, size).forEach((power, at) => {
      const size0 = Math.sqrt(power);
      top += size0 * ((at * RATE) / size);
      all += size0;
    });
  return top / Math.max(all, 1e-9);
}

export function onsets(data: Float32Array, hop = 96, rise = 1.6, floor = 0.004): number[] {
  const count = Math.floor(data.length / hop);
  const energy = new Float64Array(count);
  let held = 0;
  for (let at = 0; at < count; at++) {
    let sum = 0;
    for (let step = 0; step < hop; step++) {
      const next = data[at * hop + step]!;
      sum += (next - held) ** 2;
      held = next;
    }
    energy[at] = Math.sqrt(sum / hop);
  }
  const out: number[] = [];
  let last = -1;
  for (let at = 3; at < count - 1; at++) {
    const before = Math.max(energy[at - 1]!, energy[at - 2]!, energy[at - 3]!);
    if (energy[at]! < floor || energy[at]! < before * rise || at - last < 12) continue;
    out.push((at * hop) / RATE);
    last = at;
  }
  return out;
}

export interface Gauge {
  secs: number;
  lufs: number;
  loudest: number;
  crest: number;
}

export function gauge(wave: Wave): Gauge {
  const round = (value: number) => Math.round(value * 100) / 100;
  return {
    secs: round(lengthOf(wave) / RATE),
    lufs: round(loudness(wave)),
    loudest: round(loudest(wave)),
    crest: round(crestOf(wave)),
  };
}

import { crestOf } from "./dynamics.ts";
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

function loudness(wave: Wave): number {
  const powers = blocks(wave, samples(0.4), samples(0.1));
  const heard = powers.filter((power) => lufs(power) > -70);
  const gate = lufs(mean(heard)) - 10;
  return lufs(mean(heard.filter((power) => lufs(power) > gate)));
}

export function loudest(wave: Wave, secs = 0.4): number {
  return lufs(Math.max(...blocks(wave, samples(secs), samples(0.05))));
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

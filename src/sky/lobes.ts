import { clamp, ease } from "#/math.ts";
import { RISES } from "#/render/index.ts";

export const GROUND = 0.12;
export const VEIL = { from: 0.03, to: 0.3, share: 0.42 } as const;
export const HALO = [
  { tight: 7, bright: 0.17 },
  { tight: 90, bright: 0.36 },
] as const;
const DISC = { from: 0.996, to: 0.999, bright: 14.5 } as const;
const RINGS = 28;
const SPOKES = 14;

type Span = readonly [from: number, to: number];

const risen = (at: number, [from, to]: Span): number => ease((at - from) / (to - from));

export interface Shares {
  low: number;
  mid: number;
  ground: number;
  cloud: number;
}

function sharesAt(high: number): Shares {
  const ground = ease(-high / GROUND);
  const top = risen(high, RISES.high);
  const mid = risen(high, RISES.mid);
  return {
    low: (1 - mid) * (1 - top) * (1 - ground),
    mid: mid * (1 - top) * (1 - ground),
    ground,
    cloud: risen(high, [VEIL.from, VEIL.to]) * VEIL.share * (1 - ground),
  };
}

function glareAt(near: number): number {
  const a = clamp(near, 0, 1);
  const halo = HALO.reduce((sum, { tight, bright }) => sum + a ** tight * bright, 0);
  return halo + risen(a, [DISC.from, DISC.to]) * DISC.bright;
}

function* lobe(rough: number, at: number): Generator<readonly [weight: number, at: number]> {
  const wide = Math.max(1e-4, rough * rough) ** 2;
  const rest = Math.sqrt(Math.max(0, 1 - at * at));
  for (let ring = 0; ring < RINGS; ring++) {
    const u = (ring + 0.5) / RINGS;
    const c = (2 * (1 - u)) / (1 + (wide - 1) * u) - 1;
    if (c <= 0) continue;
    const aside = rest * Math.sqrt(1 - c * c);
    for (let spoke = 0; spoke < SPOKES; spoke++)
      yield [c, at * c + aside * Math.cos(((spoke + 0.5) / SPOKES) * Math.PI)];
  }
}

export function sharesOver(rough: number, high: number): Shares {
  const sum = { low: 0, mid: 0, ground: 0, cloud: 0 };
  let whole = 0;
  for (const [weight, at] of lobe(rough, high)) {
    const each = sharesAt(at);
    for (const key of ["low", "mid", "ground", "cloud"] as const) sum[key] += each[key] * weight;
    whole += weight;
  }
  for (const key of ["low", "mid", "ground", "cloud"] as const) sum[key] /= whole;
  return sum;
}

export function glareOver(rough: number, near: number): number {
  let [sum, whole] = [0, 0];
  for (const [weight, at] of lobe(rough, near)) {
    sum += glareAt(at) * weight;
    whole += weight;
  }
  return sum / whole;
}

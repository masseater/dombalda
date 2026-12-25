export const RATE = 48_000;

export type Wave = readonly [Float32Array, Float32Array];

export function blank(length: number): Wave {
  return [new Float32Array(length), new Float32Array(length)];
}

export function lengthOf(wave: Wave): number {
  return wave[0].length;
}

export function samples(secs: number): number {
  return Math.round(secs * RATE);
}

export function gainOf(db: number): number {
  return 10 ** (db / 20);
}

export function dbOf(gain: number): number {
  return 20 * Math.log10(Math.max(gain, 1e-9));
}

export function lay(onto: Wave, piece: Wave, at: number, gain = 1, pan = 0): void {
  const turn = ((Math.max(-1, Math.min(1, pan)) + 1) * Math.PI) / 4;
  const shares = [gain * Math.SQRT2 * Math.cos(turn), gain * Math.SQRT2 * Math.sin(turn)] as const;
  const from = Math.max(0, -at);
  const to = Math.min(lengthOf(piece), lengthOf(onto) - at);
  for (const side of [0, 1] as const) {
    const out = onto[side];
    const data = piece[side];
    const share = shares[side];
    for (let step = from; step < to; step++) out[at + step]! += data[step]! * share;
  }
}

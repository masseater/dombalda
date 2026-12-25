const STOPS = { least: 34, base: 0.05, per: 1500, most: 0.17, heavy: 1.4 } as const;

export function stillFor(harm: number, heavy: boolean): number {
  const { least, most, base, per } = STOPS;
  if (harm < least) return 0;
  return Math.min(most, base + harm / per) * (heavy ? STOPS.heavy : 1);
}

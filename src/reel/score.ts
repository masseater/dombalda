interface Hit {
  at: number;
  kind: string;
}

export interface Score {
  bpm: number;
  secs: number;
  bars: readonly number[];
  hits: readonly Hit[];
}

export function onset({ hits }: Score, kind: string, nth = 0): number {
  const hit = hits.filter((each) => each.kind === kind)[nth];
  if (!hit) throw new Error(`曲に ${kind} の ${(nth + 1).toString()} 打目がない`);
  return hit.at;
}

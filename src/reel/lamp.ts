export interface Glow {
  at: number;
  share: number;
}

export function glowAt(glows: readonly Glow[], now: number): number {
  return glows.findLast(({ at }) => at <= now)?.share ?? 1;
}

function from(start: number, steps: readonly (readonly [number, number])[]): Glow[] {
  return steps.map(([after, share]) => ({ at: start + after, share }));
}

export function lit(start: number, beat: number): Glow[] {
  return from(start, [
    [0, 0.5],
    [0.07, 0.03],
    [beat, 0.65],
    [beat + 0.07, 0.08],
    [beat + 0.16, 0.45],
    [beat + 0.23, 0.05],
    [beat * 2, 1],
  ]);
}

export function dead(end: number): Glow[] {
  return from(end - 2, [
    [0, 0.4],
    [0.08, 1],
    [0.3, 0.25],
    [0.38, 0.8],
    [0.7, 0.05],
    [0.78, 0.35],
    [0.86, 0],
  ]);
}

export const TICKS = 30;
export const TICK = 1 / TICKS;

export function ticks(seconds: number): number {
  return Math.round(seconds * TICKS);
}

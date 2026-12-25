const LETTERS = "ACDEFHJKLMNPRTUVWXY3479";
const PICKED = 4;

export const CODE = { length: PICKED + 1, pattern: /^[A-Z0-9]{5}$/ } as const;

function lastOf(picks: readonly number[]): number {
  return picks.reduce((sum, pick, at) => sum + pick * (at + 2), 0) % LETTERS.length;
}

export function codeOf(bytes = crypto.getRandomValues(new Uint8Array(PICKED))): string {
  const picks = Array.from(bytes, (byte) => byte % LETTERS.length);
  return [...picks, lastOf(picks)].map((pick) => LETTERS[pick]).join("");
}

export function genuine(code: string): boolean {
  const picks = Array.from(code, (letter) => LETTERS.indexOf(letter));
  return (
    picks.length === CODE.length &&
    !picks.includes(-1) &&
    lastOf(picks.slice(0, PICKED)) === picks[PICKED]
  );
}

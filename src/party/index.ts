import type { TemperId } from "#/rules/index.ts";
import { browserMeans, keptLeft } from "./means.ts";
import { Party } from "./party.ts";

export type { Party } from "./party.ts";

export function cook(temper: TemperId): Party {
  return Party.cook(browserMeans(), temper, Math.floor(Math.random() * 1e9));
}

export function visit(code: string): Party {
  return Party.visit(browserMeans(), code);
}

export function resume(code: string): Party | undefined {
  const kept = keptLeft();
  if (!kept || (code && kept.code !== code)) return undefined;
  return Party.resume(browserMeans(), kept);
}

import type { TemperId } from "#/rules/index.ts";
import { browserMeans, keptLeft } from "./means.ts";
import { Party } from "./party.ts";

export function join(code: string, temper: TemperId): Party {
  const kept = keptLeft();
  if (kept && (!code || kept.code === code)) return Party.resume(browserMeans(), kept);
  if (code) return Party.visit(browserMeans(), code);
  return Party.cook(browserMeans(), temper, Math.floor(Math.random() * 1e9));
}

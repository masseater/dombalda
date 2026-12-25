import type { TemperId } from "#/rules/index.ts";

export interface Temper {
  lead: number;
  keen: number;
  slow: number;
}

export const TEMPER: Record<TemperId, Temper> = {
  easy: { lead: 0.3, keen: 0.1, slow: 0.8 },
  plain: { lead: 0.7, keen: 0.3, slow: 0.3 },
  keen: { lead: 1, keen: 0.75, slow: 0.05 },
};

import type { SeatCard } from "#/net/index.ts";
import type { Scene } from "#/play/index.ts";
import { AKA } from "#/rules/index.ts";
import type { FlowState, HeroState, Side, Tally, TemperId } from "#/rules/index.ts";

export interface Bill {
  you: number;
  temper: TemperId;
  flow: FlowState;
  heroes: readonly HeroState[];
  seats: readonly SeatCard[];
  tally: readonly Tally[];
  shares: readonly number[];
  at: Date;
}

export const RESULTS = { won: "勝ち", lost: "負け", draw: "引き分け" } as const;
type Result = keyof typeof RESULTS;

export function copied({ flow, heroes, you }: Scene): Pick<Bill, "flow" | "heroes" | "you"> {
  return { you, flow: { ...flow }, heroes: heroes.map((hero) => ({ ...hero })) };
}

export function mineOf(bill: Bill): HeroState {
  return bill.heroes.find((hero) => hero.id === bill.you)!;
}

export function resultOf(winner: FlowState["winner"], side: Side): Result {
  if (winner === "draw") return "draw";
  return winner === (side === AKA ? "aka" : "shiro") ? "won" : "lost";
}

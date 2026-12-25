import type { TemperId } from "#/rules/index.ts";

export interface Temper {
  beat: number;
  think: number;
  react: number;
  dodge: number;
  stray: number;
  lead: number;
  nerve: number;
  rest: number;
  lull: number;
  poise: number;
  flee: number;
  slip: number;
  patience: number;
  turns: number;
  drills: boolean;
}

export type Wit = TemperId | "aide";

export function mateOf(rivals: TemperId): Wit {
  return rivals === "keen" ? "aide" : "plain";
}

const KEEN: Temper = {
  beat: 2,
  think: 7,
  react: 5,
  dodge: 0.88,
  stray: 0.03,
  lead: 0.92,
  nerve: 0.05,
  rest: 6,
  lull: 0,
  poise: 0,
  flee: 0.3,
  slip: 1,
  patience: 0.55,
  turns: 3,
  drills: true,
};

export const TEMPER: Record<Wit, Temper> = {
  easy: {
    beat: 5,
    think: 20,
    react: 17,
    dodge: 0.12,
    stray: 0.2,
    lead: 0.25,
    nerve: 0.45,
    rest: 80,
    lull: 30,
    poise: 10,
    flee: 0.14,
    slip: 0.1,
    patience: 0.2,
    turns: 1,
    drills: false,
  },
  plain: {
    beat: 4,
    think: 16,
    react: 15,
    dodge: 0.25,
    stray: 0.07,
    lead: 0.5,
    nerve: 0.35,
    rest: 56,
    lull: 28,
    poise: 8,
    flee: 0.19,
    slip: 0.15,
    patience: 0.31,
    turns: 2,
    drills: false,
  },
  keen: KEEN,
  aide: { ...KEEN, stray: 0.1, lead: 0.65, rest: 24, lull: 24, poise: 4, slip: 0.06 },
};

import { sizeOf } from "#/rules/index.ts";
import type { DishId } from "./pantry.ts";

export const RANKS = ["garnish", "side", "main", "star"] as const;
export type Rank = (typeof RANKS)[number];

export type Crowd =
  | "blow"
  | "deep"
  | "break"
  | "scatter"
  | "swing"
  | "step"
  | "post"
  | "mob"
  | "town"
  | "glass"
  | "car"
  | "axle"
  | "wagon";

export interface Spot {
  x: number;
  z: number;
}

export interface Order {
  dish: DishId;
  rank: Rank;
  db: number;
  shift?: number;
  late?: number;
  until?: number;
  spot?: Spot;
  carry?: number;
  crowd?: Crowd;
  who?: number;
  echo?: number;
  blow?: boolean;
}

const DEEPENS = 9.6;

export const deepOf = (mass: number): number => -DEEPENS * Math.log2(sizeOf(mass));

export const spotOf = ({ x, z }: Spot): Spot => ({ x, z });

export const turned = <T>(dishes: readonly T[], turn: number): T =>
  dishes[Math.abs(Math.round(turn)) % dishes.length]!;

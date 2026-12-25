import { diceOf } from "./dice.ts";
import type { TrainState } from "./state.ts";
import { RAIL } from "./town.ts";

export const TRAIN_RULE = {
  every: 60,
  bell: 10,
  stops: 10,
  pace: 72,
  brake: 26,
  pull: 15,
  from: 340,
  engine: 18,
  cars: 8,
  car: 14,
  wide: 3.4,
  high: 4.2,
  hp: 640,
  cargo: 0.5,
  ram: 0.16,
  fling: { far: 46, secs: 0.7, high: 12 },
  heaps: 2,
  crash: { size: 11, harm: 420 },
  gone: 4,
} as const;

export const TRAIN_LONG = TRAIN_RULE.engine + TRAIN_RULE.cars * TRAIN_RULE.car;

type Run = Pick<TrainState, "x" | "way">;
type Wreck = Pick<TrainState, "id" | "x" | "way" | "line" | "pace">;

export interface Lying {
  x: number;
  z: number;
  face: number;
  secs: number;
}

export function carAt({ x, way }: Run, car: number): number {
  return x - way * (TRAIN_RULE.engine + (car + 0.5) * TRAIN_RULE.car);
}

export function lyingAt(train: Wreck, car: number): Lying {
  const dice = diceOf(train.id * 64 + car);
  const out = (car % 2 ? 1 : -1) * dice.between(9, 19);
  const slid = train.way * (6 + train.pace * dice.between(0.25, 0.5));
  return {
    x: carAt(train, car) + slid,
    z: train.line * RAIL.z + out,
    face: dice.between(-0.9, 0.9) + (train.way > 0 ? 0 : Math.PI),
    secs: 0.25 + car * 0.1,
  };
}

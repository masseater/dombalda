import type { Matrix4 } from "three/webgpu";
import type { Fleet } from "#/cast/index.ts";
import type { Mover, Rolling } from "../rolling.ts";
import type { Drive } from "./driving.ts";
import type { Hop } from "./hops.ts";
import type { CarKind, Parked } from "./layout.ts";

export interface Car extends Mover {
  readonly parked: Parked;
  readonly fleet: Fleet;
  readonly row: number;
  readonly body: Matrix4;
  readonly nervous: boolean;
  readonly fear: number;
  readonly hop: Hop;
  rolling: Rolling;
  drive: Drive | null;
  waits: number;
  shown: boolean;
  flat: number;
  rests: number;
  kicks: number;
  alarm: number;
}

interface Body {
  half: number;
  roof: number;
  long: number;
  light: number;
}

export const BODIES: Record<CarKind, Body> = {
  kei: { half: 0.74, roof: 1.72, long: 3.4, light: 1.2 },
  sedan: { half: 0.89, roof: 1.42, long: 4.6, light: 1 },
  taxi: { half: 0.85, roof: 1.75, long: 4.4, light: 1 },
  van: { half: 0.96, roof: 2.9, long: 4.7, light: 0.85 },
  bus: { half: 1.25, roof: 3.02, long: 10.4, light: 0.45 },
  patrol: { half: 0.89, roof: 1.62, long: 4.6, light: 0.95 },
  koban: { half: 2.4, roof: 3.9, long: 5.8, light: 0 },
};

export const whole = ({ flat, kicks }: Car): boolean => flat === 0 && kicks === 0;

import type { Rig } from "#/cast/index.ts";
import type { Effects } from "#/effects/index.ts";
import type { Stance } from "./stance.ts";

export interface Motion {
  pose(stance: Stance, secs: number): void;
  flinch(face: number, power: number): void;
  reset(): void;
}

export type Mover = (rig: Rig, effects: Effects) => Motion;

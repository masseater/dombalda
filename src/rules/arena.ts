import { AKA, AO } from "./names.ts";
import type { PostKind, Side } from "./names.ts";

export interface Dot {
  x: number;
  z: number;
}

export interface PostSpot extends Dot {
  side: Side;
  post: PostKind;
}

export const POSTS_AT: readonly PostSpot[] = [
  { side: AKA, post: "tower", x: -300, z: 0 },
  { side: AKA, post: "pylon", x: -205, z: 0 },
  { side: AKA, post: "pylon", x: -110, z: 0 },
  { side: AO, post: "tower", x: 300, z: 0 },
  { side: AO, post: "pylon", x: 205, z: 0 },
  { side: AO, post: "pylon", x: 110, z: 0 },
];

export const HOMES: readonly (readonly Dot[])[] = [
  [
    { x: -262, z: 0 },
    { x: -271, z: -27 },
    { x: -271, z: 27 },
  ],
  [
    { x: 262, z: 0 },
    { x: 271, z: 27 },
    { x: 271, z: -27 },
  ],
];

export const DAY = { dusk: 130, night: 270, end: 450 } as const;

export function hourAt(clock: number): 0 | 1 | 2 {
  return clock >= DAY.night ? 2 : clock >= DAY.dusk ? 1 : 0;
}

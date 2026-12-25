import type { Act } from "#/rules/index.ts";

export interface Stance {
  x: number;
  z: number;
  lift: number;
  face: number;
  vx: number;
  vz: number;
  size: number;
  full: number;
  act: Act;
  step: number;
  since: number;
  aimX: number;
  aimZ: number;
  marks: number;
  prey: { x: number; y: number; z: number } | null;
  out: number;
  fallen: number;
}

export const SPOTS = [
  "head",
  "jaw",
  "chest",
  "back",
  "fistL",
  "fistR",
  "footL",
  "footR",
  "tail",
] as const;
export type SpotName = (typeof SPOTS)[number];

export const PROPS = ["crate", "car", "part"] as const;
export type PropName = (typeof PROPS)[number];

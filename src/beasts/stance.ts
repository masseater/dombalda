import type { Vector3 } from "three/webgpu";
import type { Act, HeroId } from "#/rules/index.ts";

export interface Stance {
  hero: HeroId;
  x: number;
  z: number;
  lift: number;
  face: number;
  vx: number;
  vz: number;
  size: number;
  full: number;
  parts: number;
  whole: number;
  act: Act;
  step: number;
  since: number;
  aimX: number;
  aimZ: number;
  marks: number;
  prey: Vector3 | null;
  eye: Vector3;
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

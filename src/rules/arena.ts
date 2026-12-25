import { clamp, gap } from "#/math.ts";
import type { PostState } from "./state.ts";
import type { Side } from "./names.ts";
import { AKA, SHIRO } from "./names.ts";

export interface Rock {
  kind: "daikon" | "konjac";
  x: number;
  z: number;
  r: number;
}

export interface Leaf {
  x: number;
  z: number;
  r: number;
}

export interface Boil {
  x: number;
  z: number;
  r: number;
  power: number;
}

export interface PostSpot {
  side: Side;
  post: PostState["post"];
  x: number;
  z: number;
}

export interface Timetable {
  wave: number;
  waveEvery: number;
  hashi: number;
  hashiEvery: number;
  shime: number;
  end: number;
}

export interface Arena {
  id: ArenaId;
  times: Timetable;
  seats: number;
  radius: number;
  posts: readonly PostSpot[];
  lanes: readonly (readonly { x: number; z: number }[])[];
  rocks: readonly Rock[];
  leaves: readonly Leaf[];
  boils: readonly Boil[];
  rim: number;
  start(x: number, z: number): 1 | -1;
}

export type ArenaId = "straight";

const STRAIGHT: Arena = {
  id: "straight",
  times: { wave: 3, waveEvery: 17, hashi: 75, hashiEvery: 60, shime: 300, end: 420 },
  seats: 1,
  radius: 40,
  posts: [
    { side: AKA, post: "core", x: -33, z: 0 },
    { side: AKA, post: "bag", x: -16.5, z: 0 },
    { side: SHIRO, post: "core", x: 33, z: 0 },
    { side: SHIRO, post: "bag", x: 16.5, z: 0 },
  ],
  lanes: [
    [
      { x: -33, z: 0 },
      { x: 33, z: 0 },
    ],
  ],
  rocks: [
    { kind: "daikon", x: -4, z: 12, r: 3 },
    { kind: "daikon", x: 4, z: -12, r: 3 },
    { kind: "daikon", x: -20, z: -14, r: 3.4 },
    { kind: "daikon", x: 20, z: 14, r: 3.4 },
    { kind: "konjac", x: 14, z: -22, r: 2.6 },
    { kind: "konjac", x: -14, z: 22, r: 2.6 },
  ],
  leaves: [
    { x: 7, z: 19, r: 4.6 },
    { x: -7, z: -19, r: 4.6 },
  ],
  boils: [
    { x: 0, z: 0, r: 13, power: 1.5 },
    { x: -14, z: 12, r: 6, power: 1.3 },
    { x: 14, z: -12, r: 6, power: 1.3 },
  ],
  rim: 0.55,
  start: (x) => (x < 0 ? 1 : -1),
};

const ARENAS: Record<ArenaId, Arena> = { straight: STRAIGHT };

export function arenaOf(id: ArenaId): Arena {
  return ARENAS[id];
}

export function heatAt(arena: Arena, x: number, z: number): number {
  const out = gap(x, z, 0, 0) / arena.radius;
  let heat = 1 - (1 - arena.rim) * clamp((out - 0.55) / 0.4, 0, 1);
  for (const boil of arena.boils) {
    const near = 1 - gap(x, z, boil.x, boil.z) / boil.r;
    if (near > 0) heat = Math.max(heat, 1 + (boil.power - 1) * Math.min(1, near * 2));
  }
  return heat;
}

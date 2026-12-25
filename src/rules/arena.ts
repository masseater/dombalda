import { clamp, gap } from "#/math.ts";
import { AKA, SHIRO } from "./names.ts";
import type { PostKind, Side } from "./names.ts";

export interface Dot {
  x: number;
  z: number;
}

export interface Rock extends Dot {
  kind: "daikon" | "konjac";
  r: number;
}

export interface Leaf extends Dot {
  r: number;
}

export interface Boil extends Dot {
  r: number;
  power: number;
}

export interface PostSpot extends Dot {
  side: Side;
  post: PostKind;
  lane: number;
}

export interface Timetable {
  wave: number;
  waveEvery: number;
  hashi: number;
  hashiEvery: number;
  aku: number;
  akuEvery: number;
  akuShime: number;
  tender: number;
  shime: number;
  end: number;
}

export interface Arena {
  times: Timetable;
  radius: number;
  posts: readonly PostSpot[];
  lanes: readonly (readonly Dot[])[];
  rocks: readonly Rock[];
  leaves: readonly Leaf[];
  boils: readonly Boil[];
  aku: Dot;
  rim: number;
  start(x: number, z: number): 1 | -1;
}

function turned<T extends Dot>(half: readonly T[]): T[] {
  return [...half, ...half.map((each) => ({ ...each, x: -each.x, z: -each.z }))];
}

const LOBE = 28;
const EYE = 7;

export const POT: Arena = {
  times: {
    wave: 4,
    waveEvery: 22,
    hashi: 90,
    hashiEvery: 65,
    aku: 150,
    akuEvery: 120,
    akuShime: 45,
    tender: 150,
    shime: 480,
    end: 600,
  },
  radius: 56,
  posts: [
    { side: AKA, post: "core", x: -46, z: 0, lane: 0 },
    { side: AKA, post: "bag", x: -35, z: -18.3, lane: 0 },
    { side: AKA, post: "bag", x: -19, z: 25.3, lane: 1 },
    { side: SHIRO, post: "core", x: 46, z: 0, lane: 0 },
    { side: SHIRO, post: "bag", x: 19, z: -25.3, lane: 0 },
    { side: SHIRO, post: "bag", x: 35, z: 18.3, lane: 1 },
    { side: AKA, post: "naruto", x: 0, z: -LOBE, lane: 0 },
    { side: SHIRO, post: "naruto", x: 0, z: LOBE, lane: 1 },
  ],
  lanes: [
    [
      { x: -46, z: 0 },
      { x: -38, z: -15 },
      { x: -21, z: -27 },
      { x: 0, z: -LOBE },
      { x: 21, z: -25 },
      { x: 37, z: -13 },
      { x: 46, z: 0 },
    ],
    [
      { x: -46, z: 0 },
      { x: -37, z: 13 },
      { x: -21, z: 25 },
      { x: 0, z: LOBE },
      { x: 21, z: 27 },
      { x: 38, z: 15 },
      { x: 46, z: 0 },
    ],
  ],
  rocks: turned<Rock>([
    { kind: "daikon", x: -14, z: -11, r: 3.4 },
    { kind: "konjac", x: -16, z: 11, r: 2.8 },
    { kind: "konjac", x: -33, z: 3, r: 2.8 },
    { kind: "daikon", x: -28, z: -40, r: 3.4 },
    { kind: "konjac", x: -31, z: 37, r: 2.8 },
  ]),
  leaves: turned<Leaf>([
    { x: -9, z: -41, r: 4.6 },
    { x: -23, z: -4, r: 4.2 },
  ]),
  boils: [
    { x: 0, z: 0, r: 10, power: 1.5 },
    { x: 0, z: -LOBE, r: EYE, power: 1.7 },
    { x: 0, z: LOBE, r: EYE, power: 1.7 },
  ],
  aku: { x: 0, z: 0 },
  rim: 0.55,
  start: (x, z) => {
    if (gap(x, z, 0, -LOBE) < EYE) return 1;
    if (gap(x, z, 0, LOBE) < EYE) return -1;
    if (gap(x, z, 0, -LOBE) < LOBE) return -1;
    if (gap(x, z, 0, LOBE) < LOBE) return 1;
    return x < 0 ? 1 : -1;
  },
};

export function heatAt(arena: Arena, x: number, z: number): number {
  const out = gap(x, z, 0, 0) / arena.radius;
  let heat = 1 - (1 - arena.rim) * clamp((out - 0.55) / 0.4, 0, 1);
  for (const boil of arena.boils) {
    const near = 1 - gap(x, z, boil.x, boil.z) / boil.r;
    if (near > 0) heat = Math.max(heat, 1 + (boil.power - 1) * Math.min(1, near * 2));
  }
  return heat;
}

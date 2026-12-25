import type { PostKind } from "#/rules/index.ts";

export interface Build {
  loads: readonly (readonly [low: number, high: number, mass: number])[];
  chord: number;
  brace: number;
  pins: number;
  knee: number;
  waist: readonly [low: number, high: number];
  push: number;
  gap: number;
  gives: number;
  parts: number;
}

export type Wound = { at: number } & (
  | { drop: string }
  | { hang: string }
  | { leg: number; bend: number }
  | { lean: number }
);

export interface Frailty {
  slow: number;
  quick: number;
  give: number;
  hinge: number;
  wounds: (out: 1 | -1) => readonly Wound[];
}

export const BUILDS: Record<PostKind, Build> = {
  tower: {
    loads: [
      [38, 50, 70],
      [63, 63, 14],
      [90, 100, 90],
      [150, 150, 6],
    ],
    chord: 3.2,
    brace: 1.6,
    pins: 3,
    knee: 20,
    waist: [76.5, 90],
    push: 0.5,
    gap: 0.45,
    gives: 0.17,
    parts: 0.23,
  },
  pylon: {
    loads: [
      [36, 37, 3],
      [45, 46, 3],
      [54, 55, 3],
    ],
    chord: 3.2,
    brace: 1.6,
    pins: 2,
    knee: 9.2,
    waist: [27.4, 36.4],
    push: 0.4,
    gap: 0.3,
    gives: 0.24,
    parts: 9,
  },
};

const facing = (out: 1 | -1, east: number, west: number) => (out > 0 ? east : west);

export const FRAILTY: Record<PostKind, Frailty> = {
  tower: {
    slow: 2.6,
    quick: 9.4,
    give: 2.6,
    hinge: 38,
    wounds: (out) => [
      { at: 0.06, drop: `p${facing(out, 5, 1)}` },
      { at: 0.13, hang: `d3.${facing(out, 1, 3)}a` },
      { at: 0.2, drop: `p${facing(out, 3, 7)}` },
      { at: 0.27, hang: "d8.0b" },
      { at: 0.33, leg: facing(out, 0, 1), bend: 0.9 },
      { at: 0.4, hang: `d4.${facing(out, 1, 3)}b` },
      { at: 0.46, drop: `board.${facing(out, 1, 0)}` },
      { at: 0.52, lean: 0.022 },
      { at: 0.58, drop: "p0" },
      { at: 0.62, hang: "d5.0a" },
      { at: 0.68, leg: facing(out, 0, 1), bend: 2.1 },
      { at: 0.72, lean: 0.045 },
      { at: 0.76, hang: `d7.${facing(out, 1, 3)}a` },
      { at: 0.8, drop: "p4" },
      { at: 0.86, leg: facing(out, 3, 2), bend: 1.2 },
      { at: 0.9, lean: 0.07 },
      { at: 0.93, hang: "d3.2b" },
      { at: 0.95, drop: "p6" },
    ],
  },
  pylon: {
    slow: 6.2,
    quick: 19,
    give: 1.7,
    hinge: 18,
    wounds: (out) => [
      { at: 0.12, hang: `d1.${facing(out, 1, 3)}a` },
      { at: 0.28, leg: facing(out, 0, 1), bend: 0.45 },
      { at: 0.36, hang: "d2.0b" },
      { at: 0.46, lean: 0.03 },
      { at: 0.56, hang: "d3.2a" },
      { at: 0.66, leg: facing(out, 0, 1), bend: 1 },
      { at: 0.7, lean: 0.065 },
      { at: 0.8, hang: `d1.${facing(out, 3, 1)}b` },
      { at: 0.88, lean: 0.1 },
      { at: 0.92, hang: "d4.0a" },
    ],
  },
};

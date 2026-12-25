import type { Draft } from "#/forge/index.ts";
import { car, carPaints, parked, plateOf } from "./street/car.ts";
import type { CarShape } from "./street/car.ts";

const SHAPE: CarShape = {
  wide: 1.78,
  sill: 0.19,
  tyre: 0.32,
  axles: [1.4, -1.36],
  deck: [
    [2.32, 0.5],
    [2.28, 0.68],
    [2.02, 0.79],
    [1.05, 0.93],
    [-1.55, 0.98],
    [-2.24, 0.99],
    [-2.33, 0.72],
  ],
  foot: [
    [1.06, 0.92],
    [-1.78, 0.98],
  ],
  roof: [
    [0.22, 1.42],
    [-0.94, 1.42],
  ],
  tight: 0.16,
  posts: [0.5],
  tail: 0.1,
  light: 0.64,
  doors: [0.78, -0.26, -1.16],
};

const draft: Draft = (k) =>
  parked("sedan", k).put("root", car(k, SHAPE, carPaints(k), plateOf("ふ", "82-14")));

export default draft;

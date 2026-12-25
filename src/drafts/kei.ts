import type { Draft } from "#/forge/index.ts";
import { car, carPaints, parked, plateOf } from "./street/car.ts";
import type { CarShape } from "./street/car.ts";

const SHAPE: CarShape = {
  wide: 1.475,
  sill: 0.2,
  tyre: 0.28,
  axles: [1.26, -1.26],
  deck: [
    [1.7, 0.55],
    [1.67, 0.75],
    [1.52, 0.88],
    [1.1, 0.99],
    [-1.63, 1.01],
    [-1.695, 0.7],
  ],
  foot: [
    [1.12, 0.98],
    [-1.6, 1],
  ],
  roof: [
    [0.6, 1.72],
    [-1.52, 1.71],
  ],
  tight: 0.08,
  posts: [0.4, 0.8],
  tail: 0.14,
  light: 0.7,
  doors: [0.86, 0.02, -1.02],
  slide: true,
};

const draft: Draft = (k) =>
  parked("kei", k).put(
    "root",
    car(k, SHAPE, carPaints(k), plateOf("さ", "36-07", "#e9c32c", "#17181a")),
  );

export default draft;

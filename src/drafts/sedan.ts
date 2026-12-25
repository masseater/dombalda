import type { Draft } from "#/forge/index.ts";
import { car, carPaints, parked, plateOf, SALOON } from "./street/car.ts";

const draft: Draft = (k) =>
  parked("sedan", k).put("root", car(k, SALOON, carPaints(k), plateOf("ふ", "82-14")));

export default draft;

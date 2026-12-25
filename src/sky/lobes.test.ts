import { expect, test } from "vite-plus/test";
import { glareOver, sharesOver } from "./lobes.ts";

const HIGHS = [-1, -0.3, -0.05, 0, 0.05, 0.3, 1];
const ROUGHS = [0, 0.3, 0.6, 1];

test("どの粗さと向きでも、空と地面の色の割合は 0 から 1 に収まる", () => {
  for (const rough of ROUGHS)
    for (const high of HIGHS) {
      const { low, mid, ground } = sharesOver(rough, high);
      expect(Math.min(low, mid, ground)).toBeGreaterThanOrEqual(0);
      expect(low + mid + ground).toBeLessThanOrEqual(1 + 1e-9);
    }
});

test("なめらかな面は真下に地面だけを映し、粗い面は横を向くと空と地面を半分ずつ受ける", () => {
  expect(sharesOver(0, -1).ground).toBeCloseTo(1, 3);
  expect(sharesOver(0, 0.5).ground).toBeCloseTo(0, 3);
  expect(sharesOver(1, 0).ground).toBeGreaterThan(0.35);
  expect(sharesOver(1, 0).ground).toBeLessThan(0.5);
});

test("粗いほど、太陽の映り込みは弱く、広くなる", () => {
  const [sharp, dull] = [glareOver(0.1, 1), glareOver(0.8, 1)];
  expect(sharp).toBeGreaterThan(dull * 4);
  expect(glareOver(0.8, 0.6)).toBeGreaterThan(glareOver(0.1, 0.6));
});

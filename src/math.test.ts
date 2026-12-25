import { expect, test } from "vite-plus/test";
import { atan2, cos, sin, TAU } from "./math.ts";

const TURNS = Array.from({ length: 4001 }, (_, at) => ((at - 2000) / 400) * TAU);

test("どのブラウザでも同じ値になる三角関数が、本来の値から 1 億分の 1 も離れない", () => {
  for (const angle of TURNS) {
    expect(Math.abs(sin(angle) - Math.sin(angle))).toBeLessThan(1e-8);
    expect(Math.abs(cos(angle) - Math.cos(angle))).toBeLessThan(1e-8);
  }
});

test("向きを座標から求めても、本来の値から 1 億分の 1 も離れない", () => {
  for (const angle of TURNS) {
    const [x, y] = [Math.cos(angle) * 7, Math.sin(angle) * 7];
    expect(Math.abs(atan2(y, x) - Math.atan2(y, x))).toBeLessThan(1e-8);
  }
  expect([atan2(0, 0), atan2(1, 0), atan2(-1, 0), atan2(0, -1)]).toEqual([
    0,
    Math.PI / 2,
    -Math.PI / 2,
    Math.PI,
  ]);
});

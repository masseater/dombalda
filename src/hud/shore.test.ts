import { expect, test } from "vite-plus/test";
import { around, shore } from "./shore.ts";
import type { Box, Lens, Shore } from "./shore.ts";

const NOWHERE: Box = { left: 0, top: 0, right: 0, bottom: 0 };
const ME = { x: 400, z: 200 };

const flat: Lens = { turn: 0, project: (x, _, z) => ({ x, y: z, seen: true }) };

function low(...nooks: Box[]): Shore {
  return { left: 30, top: 90, right: 814, bottom: 360, eave: NOWHERE, nooks };
}

function pointed(water: Shore, x: number, z: number): { x: number; y: number } {
  const { x: px, y, inside } = shore(flat, water, ME, x, 1, z);
  expect(inside).toBe(false);
  return { x: Math.round(px), y: Math.round(y) };
}

const RIGHT = around([
  { left: 730, top: 200, right: 836, bottom: 280 },
  { left: 614, top: 320, right: 660, bottom: 382 },
]);
const BELL: Box = { left: 770, top: 140, right: 830, bottom: 186 };

test("右の端の印は、小皿をよけた先で、合図のボタンもよける", () => {
  expect(pointed(low(RIGHT), 1200, 300)).toEqual({ x: 814, y: 170 });
  expect(pointed(low(RIGHT, BELL), 1200, 300)).toEqual({ x: 814, y: 110 });
});

test("下の端の印は、小皿がどちらの手の側にあっても、画面の中でよける", () => {
  expect(pointed(low(RIGHT), 900, 500)).toEqual({ x: 584, y: 360 });
  const left = around([
    { left: 8, top: 200, right: 114, bottom: 280 },
    { left: 184, top: 320, right: 230, bottom: 382 },
  ]);
  expect(pointed(low(left), 0, 500)).toEqual({ x: 260, y: 360 });
});

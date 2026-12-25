import { expect, test } from "vite-plus/test";
import { TICKS } from "#/rules/index.ts";
import { Pace } from "./pace.ts";

const RAMP = [
  { at: 15, speed: 1 },
  { at: 15.5, speed: 0.2 },
  { at: 17, speed: 0.2 },
  { at: 17.25, speed: 1.4 },
];

test("ギアを書かなければ、試合は等速で進む", () => {
  const pace = new Pace();
  expect(pace.speed(7)).toBe(1);
  expect(pace.run(3, 10)).toBe(7);
});

test("速さは、ギアとギアの間をまっすぐに移る", () => {
  const pace = new Pace(RAMP);
  expect(pace.speed(14)).toBe(1);
  expect(pace.speed(15.25)).toBeCloseTo(0.6);
  expect(pace.speed(16)).toBeCloseTo(0.2);
  expect(pace.speed(23)).toBeCloseTo(1.4);
});

test("合わせたい拍に、選んだ場面がちょうど来る", () => {
  const pace = new Pace(RAMP);
  const fps = 60;
  const [from, at] = [14, 18];
  let tick = pace.opening(from, { tick: 3000, at });
  for (let frame = 0; frame < (at - from) * fps; frame++)
    tick += (pace.speed(from + (frame + 0.5) / fps) * TICKS) / fps;
  expect(tick).toBeCloseTo(3000, 3);
});

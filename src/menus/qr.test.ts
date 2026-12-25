import { expect, test } from "vite-plus/test";
import { guardOf, qrOf } from "./qr.ts";

test("誤り訂正の符号は、規格の例と同じになる", () => {
  const data = [16, 32, 12, 86, 97, 128, 236, 17, 236, 17, 236, 17, 236, 17, 236, 17];
  expect(guardOf(data, 10)).toEqual([165, 36, 212, 193, 237, 54, 199, 135, 44, 85]);
});

test("招待のリンクは、3つの目と点線と印の付いた 33 マスの正方形になる", () => {
  const cells = qrOf("https://masseater.github.io/dombalda/#ACDEF");
  expect(cells.length).toBe(33);
  expect(cells.every((row) => row.length === 33)).toBe(true);
  const eye = [0b1111111, 0b1000001, 0b1011101, 0b1011101, 0b1011101, 0b1000001, 0b1111111];
  for (const [left, top] of [
    [0, 0],
    [26, 0],
    [0, 26],
  ] as const)
    expect(
      eye.map((_, y) =>
        Array.from({ length: 7 }, (__, x) => cells[top + y]![left + x]!).reduce(
          (sum, dark) => sum * 2 + (dark ? 1 : 0),
          0,
        ),
      ),
    ).toEqual(eye);
  expect(cells[6]!.slice(8, 25).every((dark, at) => dark === (at % 2 === 0))).toBe(true);
  expect(cells[25]![8]).toBe(true);
});

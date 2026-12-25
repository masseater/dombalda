import { expect, test } from "vite-plus/test";
import { deflated, inflated } from "./press.ts";

test("縮めた文字は元に戻り、壊れた物と、ふくらむと大きすぎる物は断る", async () => {
  const text = "鴛鴦鍋の紅と白。".repeat(400);
  const pressed = await deflated(text);
  expect(pressed.length).toBeLessThan(400);
  expect(await inflated(pressed)).toBe(text);
  await expect(inflated(pressed.map((byte) => byte ^ 0xff))).rejects.toThrow();
  await expect(inflated(await deflated("具".repeat(2 ** 20 + 1)))).rejects.toThrow("大きすぎる");
});

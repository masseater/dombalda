import { expect, test } from "vite-plus/test";
import { CREDITS } from "#/sound/index.ts";
import { OWED } from "#/studio/index.ts";

test("画面に出す音のクレジットは、素材の条件が求める文と同じ", () => {
  expect(CREDITS).toEqual(OWED);
});

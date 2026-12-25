import { DataUtils } from "three/webgpu";
import { expect, test } from "vite-plus/test";
import { SOUP_LAYERS } from "#/gloss/index.ts";
import { POT, SOUP } from "#/rules/index.ts";
import { Waves } from "./waves.ts";

const FRAME = 1 / 30;

function steepness(): number {
  const { data } = SOUP_LAYERS.sea;
  let total = 0;
  for (let at = 0; at < data.length; at += 4)
    total += Math.hypot(
      DataUtils.fromHalfFloat(data[at + 1]!),
      DataUtils.fromHalfFloat(data[at + 2]!),
    );
  return total / (data.length / 4);
}

function writes(secs: number): number[] {
  const { map } = SOUP_LAYERS.sea;
  const waves = new Waves(POT);
  waves.follow(new Uint8Array(SOUP.cells ** 2));
  return Array.from({ length: 6 }, () => {
    const before = map.version;
    waves.update(secs, [], [], 1);
    return map.version - before;
  });
}

test("1 秒 60 枚で描くときは、波を進める枚と、面へ写す枚を分ける", () => {
  expect(writes(FRAME / 2)).toEqual([0, 0, 1, 0, 1, 0]);
});

test("1 秒 30 枚で描くときは、進めた波を同じ枚のうちに面へ写す", () => {
  expect(writes(FRAME)).toEqual([1, 1, 1, 1, 1, 1]);
});

test("カメラが動き回る試合を続けても、だしの面が荒れて傾かない", () => {
  const waves = new Waves(POT);
  waves.follow(new Uint8Array(SOUP.cells ** 2));
  for (let at = 0; at < 60 / FRAME; at++) {
    const secs = at * FRAME;
    const [x, z] = [Math.cos(secs * 0.21) * 26, Math.sin(secs * 0.33) * 22];
    const swimmer = { x, z, vx: 7, vz: -4, size: 1.5, shade: 0.5 };
    if (at % 20 === 0) waves.splash(x + 3, z, 4, 0.5);
    waves.update(FRAME, [swimmer], [], 1, {
      left: x - 26,
      right: x + 26,
      top: z - 16,
      bottom: z + 13,
    });
  }
  expect(steepness()).toBeLessThan(0.03);
});

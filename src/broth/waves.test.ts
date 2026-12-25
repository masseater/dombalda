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

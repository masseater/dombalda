import { expect, test } from "vite-plus/test";
import type { Scene } from "#/play/index.ts";
import { POT } from "#/rules/index.ts";
import { vantage } from "./vantage.ts";

function sceneWith(spots: readonly { x: number; z: number }[]): Scene {
  const scene = { heroes: spots.map((spot) => ({ ...spot, out: 0 })), posts: [] };
  return scene as unknown as Scene;
}

test("何も無い所では、2 体が左右に分かれて見える正面から撮る", () => {
  const spot = { x: 0, z: 0 };
  const scene = sceneWith([
    { x: -2, z: 0 },
    { x: 2, z: 0 },
  ]);
  expect(Math.abs(vantage(scene, spot))).toBeLessThan(0.3);
});

test("大根の奥にいる具は、大根を避けた向きから撮る", () => {
  const rock = POT.rocks.find(({ kind }) => kind === "daikon")!;
  const spot = { x: rock.x, z: rock.z - 5 };
  expect(Math.abs(vantage(sceneWith([spot]), spot))).toBeGreaterThan(0.3);
});

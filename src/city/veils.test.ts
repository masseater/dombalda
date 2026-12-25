import { PerspectiveCamera } from "three/webgpu";
import { expect, test } from "vite-plus/test";
import { LOTS } from "#/rules/index.ts";
import type { Effects } from "#/effects/index.ts";
import { Falls } from "./falls.ts";
import { LotState } from "./state.ts";
import { Veils } from "./veils.ts";
import type { Body } from "./veils.ts";

const FRAME = 1 / 60;
const TALL = 24;
const silent = new Proxy({}, { get: () => () => {} }) as Effects;
const tower = LOTS.find(({ kind, h }) => kind === "office" && h > 34)!;

function scene(from: number, to: number) {
  const state = new LotState(LOTS.map(() => ({ ground: 4, story: 3 })));
  const echo = { struck: () => {}, shed: () => {} };
  const ridges = LOTS.map(() => null);
  const falls = new Falls(state, silent, echo, ridges);
  const veils = new Veils(state, falls);
  const camera = new PerspectiveCamera(56, 16 / 9, 1, 5000);
  const body: Body = { x: tower.x, y: 0, z: tower.z + to, high: TALL, wide: 18 };
  const look = (z: number) => {
    camera.position.set(tower.x, TALL * 0.9, tower.z + z);
    camera.lookAt(body.x, TALL * 0.5, body.z);
    camera.updateMatrixWorld();
  };
  const run = (secs: number) => {
    for (let left = secs; left > 0; left -= FRAME) veils.step(FRAME, camera, [body]);
  };
  look(from);
  return { falls, veils, look, run, body };
}

test("カメラと体の間で体を隠す棟は、棟ごと消える", () => {
  const { veils, run } = scene(tower.d / 2 + 22, -tower.d / 2 - 16);
  run(0.3);
  expect(veils.fade(tower.id)).toBe(1);
});

test("体の向こう側にある棟は消えない", () => {
  const { veils, run } = scene(tower.d / 2 + 70, tower.d / 2 + 16);
  run(0.5);
  expect(veils.fade(tower.id)).toBe(0);
});

test("カメラが建物に入る前に、その棟は消え終わっている", () => {
  const { veils, look, run } = scene(tower.d / 2 + 90, tower.d / 2 + 40);
  run(0.3);
  expect(veils.fade(tower.id)).toBe(0);
  for (let z = tower.d / 2 + 34; z > tower.d / 2; z -= 28 * FRAME) {
    look(z);
    run(FRAME);
  }
  expect(veils.fade(tower.id)).toBe(1);
});

test("じゃまでなくなった棟は、少し待ってから元に戻る", () => {
  const { veils, look, run } = scene(tower.d / 2 + 22, -tower.d / 2 - 16);
  run(0.3);
  look(-tower.d / 2 - 70);
  run(0.3);
  expect(veils.fade(tower.id)).toBe(1);
  run(1.2);
  expect(veils.fade(tower.id)).toBe(0);
});

test("崩れている棟は消さず、体への通り道だけを開ける", () => {
  const { falls, veils, run } = scene(tower.d / 2 + 22, -tower.d / 2 - 16);
  falls.start(tower.id, 0);
  run(0.3);
  expect(veils.fade(tower.id)).toBe(0);
  expect(veils.opened(tower.id)).toBe(true);
});
